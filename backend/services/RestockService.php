<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../models/Product.php';
require_once __DIR__ . '/../models/InventoryMovement.php';

/**
 * RestockService — warehouse cylinder state conversion.
 *
 * This service owns one business rule:
 *   empty cylinders → refilled by supplier → filled cylinders
 *
 * Flow:
 *   1. Validate product exists.
 *   2. Validate empty_stock_quantity >= requested quantity.
 *   3. Execute restockFromEmpty() atomically (guarded UPDATE).
 *   4. Log RESTOCK_REFILL movement.
 *   5. Return updated product snapshot.
 *
 * This is fundamentally different from adjustProductStock():
 *   - adjustProductStock = administrative override / supplier purchase (touches stock_quantity only)
 *   - restockProduct      = warehouse conversion (moves qty from empty → filled)
 *
 * empty_stock_quantity must NEVER be manually edited by admin.
 * It only changes via:
 *   RETURN_EMPTY   — DeliveryService on completed EXCHANGE delivery
 *   RESTOCK_REFILL — this service
 *   DAMAGED        — future: damage-recording flow
 */
class RestockService
{
    private PDO $db;
    private Product $productModel;
    private InventoryMovement $inventoryMovementModel;

    public function __construct()
    {
        $this->db                     = Database::getConnection();
        $this->productModel           = new Product();
        $this->inventoryMovementModel = new InventoryMovement();
    }

    /**
     * Convert $quantity empty cylinders into filled cylinders for a product.
     *
     * @param int $productId  The product to restock.
     * @param int $quantity   Number of empties to convert (must be > 0).
     * @param int $adminId    ID of the admin performing the restock (for audit log).
     * @return array          Updated product snapshot: id, name, stock_quantity, empty_stock_quantity.
     * @throws RuntimeException on validation failure or insufficient empty stock.
     */
    public function restockProduct(int $productId, int $quantity, int $adminId): array
    {
        if ($quantity <= 0) {
            throw new RuntimeException('Restock quantity must be greater than zero.');
        }

        $this->db->beginTransaction();

        try {
            // Re-read inside transaction to get an accurate, consistent snapshot.
            $product = $this->productModel->findById($productId);
            if (!$product) {
                throw new RuntimeException('Product not found.');
            }

            $emptyStock = (int) ($product['empty_stock_quantity'] ?? 0);

            if ($emptyStock < $quantity) {
                throw new RuntimeException(
                    'Insufficient empty cylinders. Available: ' . $emptyStock .
                    ', requested: ' . $quantity . '.'
                );
            }

            // Atomic guarded UPDATE — also validates empty_stock_quantity >= qty at DB level.
            $restocked = $this->productModel->restockFromEmpty($productId, $quantity);
            if (!$restocked) {
                // Race condition: another request consumed the stock between our read and write.
                throw new RuntimeException(
                    'Restock failed — empty stock changed during processing. Please try again.'
                );
            }

            // Audit trail: quantity is always positive; direction is in movement_type.
            $this->inventoryMovementModel->log(
                $productId,
                'RESTOCK_REFILL',
                $quantity,
                null,
                null,
                null,
                $adminId
            );

            $this->db->commit();

            $updated = $this->productModel->findById($productId);

            return [
                'id'                   => (int)    $updated['id'],
                'name'                 => (string) $updated['name'],
                'stock_quantity'       => (int)    $updated['stock_quantity'],
                'empty_stock_quantity' => (int)    $updated['empty_stock_quantity'],
            ];
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
    }
}
