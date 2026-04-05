<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class Order
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function create(array $data): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO orders (customer_id, address_id, status, time_slot, payment_method, total_amount)
             VALUES (:customer_id, :address_id, :status, :time_slot, :payment_method, :total_amount)'
        );

        $stmt->execute([
            'customer_id' => (int) $data['customer_id'],
            'address_id' => (int) $data['address_id'],
            'status' => $data['status'] ?? 'Pending',
            'time_slot' => $data['time_slot'],
            'payment_method' => $data['payment_method'] ?? 'Cash on Delivery',
            'total_amount' => $data['total_amount'],
        ]);

        return (int) $this->db->lastInsertId();
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, customer_id, address_id, status, time_slot, payment_method, total_amount, created_at, updated_at
             FROM orders
             WHERE id = :id
             LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $order = $stmt->fetch();

        return $order ?: null;
    }

    public function getByCustomerId(int $customerId): array
    {
        $stmt = $this->db->prepare(
            'SELECT id, customer_id, address_id, status, time_slot, payment_method, total_amount, created_at, updated_at
             FROM orders
             WHERE customer_id = :customer_id
             ORDER BY id DESC'
        );
        $stmt->execute(['customer_id' => $customerId]);

        return $stmt->fetchAll();
    }

    public function getDeliveredByCustomer(int $customerId): array
    {
        $stmt = $this->db->prepare(
            "SELECT id, customer_id, address_id, status, time_slot, payment_method, total_amount, created_at, updated_at
             FROM orders
             WHERE customer_id = :customer_id
               AND status = 'Delivered'
             ORDER BY id ASC"
        );
        $stmt->execute(['customer_id' => $customerId]);

        return $stmt->fetchAll();
    }

    public function countDeliveredByCustomer(int $customerId): int
    {
        $stmt = $this->db->prepare(
            "SELECT COUNT(*) AS total
             FROM orders
             WHERE customer_id = :customer_id
               AND status = 'Delivered'"
        );
        $stmt->execute(['customer_id' => $customerId]);
        $row = $stmt->fetch();

        return (int) ($row['total'] ?? 0);
    }

    public function getAll(): array
    {
        $stmt = $this->db->query(
            'SELECT id, customer_id, address_id, status, time_slot, payment_method, total_amount, created_at, updated_at
             FROM orders
             ORDER BY id DESC'
        );

        return $stmt->fetchAll();
    }

    public function updateStatus(int $orderId, string $status): bool
    {
        $stmt = $this->db->prepare('UPDATE orders SET status = :status WHERE id = :id');
        $stmt->execute([
            'id' => $orderId,
            'status' => $status,
        ]);

        return $stmt->rowCount() > 0;
    }
}
