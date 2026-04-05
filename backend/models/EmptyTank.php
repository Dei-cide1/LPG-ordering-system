<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class EmptyTank
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function findByProductId(int $productId): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, product_id, quantity, updated_at
             FROM empty_tanks
             WHERE product_id = :product_id
             LIMIT 1'
        );
        $stmt->execute(['product_id' => $productId]);
        $row = $stmt->fetch();

        return $row ?: null;
    }

    public function create(int $productId, int $quantity = 0): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO empty_tanks (product_id, quantity)
             VALUES (:product_id, :quantity)'
        );
        $stmt->execute([
            'product_id' => $productId,
            'quantity' => $quantity,
        ]);

        return (int) $this->db->lastInsertId();
    }

    public function addQuantity(int $productId, int $quantity): void
    {
        if ($quantity <= 0) {
            throw new RuntimeException('Quantity to add must be greater than zero.');
        }

        $existing = $this->findByProductId($productId);
        if (!$existing) {
            $this->create($productId, 0);
        }

        $stmt = $this->db->prepare(
            'UPDATE empty_tanks
             SET quantity = quantity + :quantity, updated_at = CURRENT_TIMESTAMP
             WHERE product_id = :product_id'
        );
        $stmt->execute([
            'product_id' => $productId,
            'quantity' => $quantity,
        ]);
    }

    public function getAllWithProductMeta(): array
    {
        $stmt = $this->db->query(
            'SELECT et.id, et.product_id, et.quantity, et.updated_at,
                    p.name AS product_name, p.size AS product_size
             FROM empty_tanks et
             INNER JOIN products p ON p.id = et.product_id
             ORDER BY et.product_id ASC'
        );

        return $stmt->fetchAll();
    }
}
