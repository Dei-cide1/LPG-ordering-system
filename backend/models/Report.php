<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class Report
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function getUserRoleCounts(): array
    {
        $stmt = $this->db->query('SELECT role, COUNT(*) AS total FROM users GROUP BY role');
        return $stmt->fetchAll();
    }

    public function getOrderStatusCounts(): array
    {
        $stmt = $this->db->query('SELECT status, COUNT(*) AS total FROM orders GROUP BY status');
        return $stmt->fetchAll();
    }

    public function getProductTotalCount(): int
    {
        return (int) $this->db->query('SELECT COUNT(*) FROM products')->fetchColumn();
    }

    public function getAvailableProductCount(): int
    {
        return (int) $this->db->query("SELECT COUNT(*) FROM products WHERE status = 'available'")->fetchColumn();
    }

    public function getLowStockProductCount(): int
    {
        return (int) $this->db->query('SELECT COUNT(*) FROM products WHERE stock_quantity <= 10')->fetchColumn();
    }

    public function getTransactionCountByStatus(string $paymentStatus): int
    {
        $stmt = $this->db->prepare('SELECT COUNT(*) FROM transactions WHERE payment_status = :payment_status');
        $stmt->execute(['payment_status' => $paymentStatus]);
        return (int) $stmt->fetchColumn();
    }

    public function getTransactionAmountByStatus(string $paymentStatus): float
    {
        $stmt = $this->db->prepare(
            'SELECT COALESCE(SUM(amount), 0) FROM transactions WHERE payment_status = :payment_status'
        );
        $stmt->execute(['payment_status' => $paymentStatus]);
        return (float) $stmt->fetchColumn();
    }

    public function getEmptyTanksWithProductMeta(): array
    {
        $stmt = $this->db->query(
            'SELECT et.product_id, p.name AS product_name, p.size AS product_size, et.quantity, et.updated_at
             FROM empty_tanks et
             INNER JOIN products p ON p.id = et.product_id
             ORDER BY et.product_id ASC'
        );

        return $stmt->fetchAll();
    }

    public function getDeclaredReturnQuantityTotal(): int
    {
        return (int) $this->db->query(
            "SELECT COALESCE(SUM(oi.quantity), 0)
             FROM orders o
             INNER JOIN deliveries d ON d.order_id = o.id
             INNER JOIN order_items oi ON oi.order_id = o.id
             WHERE o.status = 'Delivered'
               AND oi.return_empty = 1"
        )->fetchColumn();
    }

    public function getConfirmedReturnedQuantityTotal(): int
    {
        return (int) $this->db->query(
            "SELECT COALESCE(SUM(oi.quantity), 0)
             FROM orders o
             INNER JOIN deliveries d ON d.order_id = o.id
             INNER JOIN order_items oi ON oi.order_id = o.id
             WHERE o.status = 'Delivered'
               AND oi.return_empty = 1
               AND d.empty_received = 1"
        )->fetchColumn();
    }

    public function getMissingReturnRecords(): array
    {
        $stmt = $this->db->query(
            "SELECT o.id AS order_id,
                    d.staff_id,
                    o.customer_id,
                    oi.product_id,
                    oi.quantity AS declared_return_qty,
                    d.empty_received,
                    d.delivered_at
             FROM orders o
             INNER JOIN deliveries d ON d.order_id = o.id
             INNER JOIN order_items oi ON oi.order_id = o.id
             WHERE o.status = 'Delivered'
               AND oi.return_empty = 1
               AND (d.empty_received = 0 OR d.empty_received IS NULL)
             ORDER BY o.id DESC, oi.product_id ASC"
        );

        return $stmt->fetchAll();
    }
}
