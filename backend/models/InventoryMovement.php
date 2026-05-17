<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

/**
 * Data-access layer for the inventory_movements table.
 *
 * Responsibilities:
 *   - Insert movement rows (log())
 *   - Retrieve movement history per product (getByProduct())
 *
 * Rules:
 *   - quantity is ALWAYS positive — movement direction is encoded in movement_type.
 *   - This model never decides which movement type to use; callers own that decision.
 *   - No business logic lives here; all workflow decisions belong in services.
 */
class InventoryMovement
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    /**
     * Insert one inventory movement row.
     *
     * @param int         $productId      Product being tracked.
     * @param string      $movementType   One of: SALE_FILLED, RETURN_EMPTY,
     *                                    RESTOCK_REFILL, MANUAL_ADJUSTMENT,
     *                                    DAMAGED, SUPPLIER_PURCHASE.
     * @param int         $quantity       Always positive.
     * @param int|null    $referenceId    Polymorphic FK (e.g. order id, delivery id).
     * @param string|null $referenceType  Polymorphic label (e.g. 'delivery', 'order').
     * @param string|null $notes          Optional free-text note.
     * @param int|null    $createdBy      User id of the actor (admin, staff, system).
     * @return int                        Auto-incremented id of the new row.
     */
    public function log(
        int $productId,
        string $movementType,
        int $quantity,
        ?int $referenceId = null,
        ?string $referenceType = null,
        ?string $notes = null,
        ?int $createdBy = null
    ): int {
        $stmt = $this->db->prepare(
            'INSERT INTO inventory_movements
                (product_id, movement_type, quantity, reference_id, reference_type, notes, created_by)
             VALUES
                (:product_id, :movement_type, :quantity, :reference_id, :reference_type, :notes, :created_by)'
        );
        $stmt->execute([
            'product_id'     => $productId,
            'movement_type'  => $movementType,
            'quantity'       => $quantity,
            'reference_id'   => $referenceId,
            'reference_type' => $referenceType,
            'notes'          => $notes,
            'created_by'     => $createdBy,
        ]);

        return (int) $this->db->lastInsertId();
    }

    /**
     * Retrieve movement history for one product, newest first.
     * created_by_name uses TRIM(CONCAT_WS) to match the system name pattern
     * (first_name [middle_name] last_name).
     *
     * @param int      $productId
     * @param int|null $limit
     * @param int      $offset
     * @return array
     */
    public function getByProduct(int $productId, ?int $limit = null, int $offset = 0): array
    {
        $sql =
            "SELECT
                im.id,
                im.product_id,
                im.movement_type,
                im.quantity,
                im.reference_id,
                im.reference_type,
                im.notes,
                im.created_by,
                TRIM(CONCAT_WS(' ',
                    u.first_name,
                    NULLIF(u.middle_name, ''),
                    u.last_name
                )) AS created_by_name,
                im.created_at
             FROM inventory_movements im
             LEFT JOIN users u ON u.id = im.created_by
             WHERE im.product_id = :product_id
             ORDER BY im.created_at DESC, im.id DESC";

        if ($limit !== null) {
            $sql .= ' LIMIT :limit OFFSET :offset';
        }

        $stmt = $this->db->prepare($sql);
        $stmt->bindValue(':product_id', $productId, PDO::PARAM_INT);

        if ($limit !== null) {
            $stmt->bindValue(':limit',  $limit,  PDO::PARAM_INT);
            $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        }

        $stmt->execute();

        return $stmt->fetchAll();
    }

    /**
     * Retrieve all movements across products, newest first.
     * Used by admin reporting/audit views.
     */
    public function getAll(?int $limit = null, int $offset = 0): array
    {
        $sql =
            "SELECT
                im.id,
                im.product_id,
                p.name AS product_name,
                im.movement_type,
                im.quantity,
                im.reference_id,
                im.reference_type,
                im.notes,
                im.created_by,
                TRIM(CONCAT_WS(' ',
                    u.first_name,
                    NULLIF(u.middle_name, ''),
                    u.last_name
                )) AS created_by_name,
                im.created_at
             FROM inventory_movements im
             JOIN  products p ON p.id = im.product_id
             LEFT JOIN users u ON u.id = im.created_by
             ORDER BY im.created_at DESC, im.id DESC";

        if ($limit !== null) {
            $sql .= ' LIMIT :limit OFFSET :offset';
        }

        $stmt = $this->db->prepare($sql);

        if ($limit !== null) {
            $stmt->bindValue(':limit',  $limit,  PDO::PARAM_INT);
            $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        }

        $stmt->execute();

        return $stmt->fetchAll();
    }
}
