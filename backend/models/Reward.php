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

    public function generate(int $customerId): int
    {
        $orderStmt = $this->db->prepare(
            'SELECT id
             FROM orders
             WHERE customer_id = :customer_id AND status = :status
             ORDER BY id DESC
             LIMIT 1'
        );
        $orderStmt->execute([
            'customer_id' => $customerId,
            'status' => 'Delivered',
        ]);
        $order = $orderStmt->fetch();

        if (!$order) {
            return 0;
        }

        $stmt = $this->db->prepare(
            'INSERT INTO rewards (customer_id, order_id, status)
             VALUES (:customer_id, :order_id, :status)'
        );
        $stmt->execute([
            'customer_id' => $customerId,
            'order_id' => (int) $order['id'],
            'status' => 'Available',
        ]);

        return (int) $this->db->lastInsertId();
    }

    public function createForOrder(int $customerId, int $orderId): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO rewards (customer_id, order_id, status)
             VALUES (:customer_id, :order_id, :status)'
        );
        $stmt->execute([
            'customer_id' => $customerId,
            'order_id' => $orderId,
            'status' => 'Available',
        ]);

        return (int) $this->db->lastInsertId();
    }

    public function markRedeemed(int $id): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE rewards
             SET status = :status, redeemed_at = NOW()
             WHERE id = :id AND status = :available_status'
        );
        $stmt->execute([
            'id' => $id,
            'status' => 'Redeemed',
            'available_status' => 'Available',
        ]);

        return $stmt->rowCount() > 0;
    }

    public function getByCustomer(int $customerId): array
    {
        $stmt = $this->db->prepare(
            'SELECT id, customer_id, order_id, status, generated_at, redeemed_at
             FROM rewards
             WHERE customer_id = :customer_id
             ORDER BY generated_at DESC, id DESC'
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
}
