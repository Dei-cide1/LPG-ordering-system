<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class Reward
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function createLog(int $customerId, int $orderId, int $triggerOrder, int $rewardOrder): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO rewards (customer_id, order_id, trigger_order, reward_order)
             VALUES (:customer_id, :order_id, :trigger_order, :reward_order)'
        );
        $stmt->execute([
            'customer_id' => $customerId,
            'order_id' => $orderId,
            'trigger_order' => $triggerOrder,
            'reward_order' => $rewardOrder,
        ]);

        return (int) $this->db->lastInsertId();
    }

    public function getHistoryByCustomer(int $customerId): array
    {
        $stmt = $this->db->prepare(
            'SELECT r.id, r.customer_id, r.order_id, r.trigger_order, r.reward_order, r.created_at,
                    o.created_at AS reward_order_created_at
             FROM rewards r
             INNER JOIN orders o ON o.id = r.order_id
             WHERE r.customer_id = :customer_id
             ORDER BY r.id DESC'
        );
        $stmt->execute(['customer_id' => $customerId]);

        return $stmt->fetchAll();
    }

    public function hasByOrder(int $orderId): bool
    {
        $stmt = $this->db->prepare(
            'SELECT id
             FROM rewards
             WHERE order_id = :order_id
             LIMIT 1'
        );
        $stmt->execute(['order_id' => $orderId]);

        return (bool) $stmt->fetch();
    }

    public function getLatestByCustomer(int $customerId): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, customer_id, order_id, trigger_order, reward_order, created_at
             FROM rewards
             WHERE customer_id = :customer_id
             ORDER BY id DESC
             LIMIT 1'
        );
        $stmt->execute(['customer_id' => $customerId]);
        $row = $stmt->fetch();

        return $row ?: null;
    }
}
