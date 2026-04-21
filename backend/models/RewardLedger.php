<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class RewardLedger
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function getBalancesByCustomer(int $customerId): array
    {
        $stmt = $this->db->prepare(
            'SELECT rl.id, rl.user_id, rl.product_id, rl.quantity, rl.created_at, rl.updated_at,
                    p.name AS product_name, p.description, p.size, p.stock_quantity, p.image, p.status
             FROM reward_ledger rl
             INNER JOIN products p ON p.id = rl.product_id
             WHERE rl.user_id = :customer_id
               AND rl.quantity > 0
             ORDER BY rl.updated_at DESC, rl.id DESC'
        );
        $stmt->execute(['customer_id' => $customerId]);

        return $stmt->fetchAll();
    }

    public function getBalanceMapByCustomer(int $customerId, bool $forUpdate = false): array
    {
        $sql =
            'SELECT id, user_id, product_id, quantity, created_at, updated_at
             FROM reward_ledger
             WHERE user_id = :customer_id
               AND quantity > 0
             ORDER BY product_id ASC';

        if ($forUpdate) {
            $sql .= ' FOR UPDATE';
        }

        $stmt = $this->db->prepare($sql);
        $stmt->execute(['customer_id' => $customerId]);

        $rows = $stmt->fetchAll();
        $mapped = [];
        foreach ($rows as $row) {
            $mapped[(int) $row['product_id']] = $row;
        }

        return $mapped;
    }

    public function getTotalAvailableQuantity(int $customerId): int
    {
        $stmt = $this->db->prepare(
            'SELECT COALESCE(SUM(quantity), 0) AS total
             FROM reward_ledger
             WHERE user_id = :customer_id'
        );
        $stmt->execute(['customer_id' => $customerId]);
        $row = $stmt->fetch();

        return (int) ($row['total'] ?? 0);
    }

    public function incrementQuantity(int $customerId, int $productId, int $quantity): void
    {
        $stmt = $this->db->prepare(
            'INSERT INTO reward_ledger (user_id, product_id, quantity)
             VALUES (:customer_id, :product_id, :quantity)
             ON DUPLICATE KEY UPDATE
                quantity = quantity + VALUES(quantity),
                updated_at = CURRENT_TIMESTAMP'
        );
        $stmt->execute([
            'customer_id' => $customerId,
            'product_id' => $productId,
            'quantity' => $quantity,
        ]);
    }

    public function decrementQuantity(int $customerId, int $productId, int $quantity): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE reward_ledger
             SET quantity = quantity - :deduct_quantity,
                 updated_at = CURRENT_TIMESTAMP
             WHERE user_id = :customer_id
               AND product_id = :product_id
               AND quantity >= :required_quantity'
        );
        $stmt->execute([
            'customer_id' => $customerId,
            'product_id' => $productId,
            'deduct_quantity' => $quantity,
            'required_quantity' => $quantity,
        ]);

        return $stmt->rowCount() > 0;
    }
}
