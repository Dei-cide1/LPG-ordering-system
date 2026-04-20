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

    public function getOrdersReport(?string $startDate = null, ?string $endDate = null): array
    {
        $sql = 'SELECT id, customer_id, address_id, delivery_name, delivery_phone,
                       delivery_address_line, delivery_barangay, delivery_city,
                       status, time_slot, payment_method, total_amount, created_at, updated_at
                FROM orders';
        $params = [];
        $clauses = $this->buildDateRangeClauses('created_at', $startDate, $endDate, $params);

        if ($clauses !== []) {
            $sql .= ' WHERE ' . implode(' AND ', $clauses);
        }

        $sql .= ' ORDER BY id DESC';

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    public function getDeliveriesReport(?string $startDate = null, ?string $endDate = null): array
    {
        $sql = 'SELECT d.id, d.order_id, d.staff_id, d.empty_received, d.assigned_at, d.started_at, d.delivered_at, d.notes,
                       o.status AS order_status, o.customer_id, o.delivery_name, o.delivery_phone,
                       o.delivery_address_line, o.delivery_barangay, o.delivery_city, o.time_slot, o.total_amount
                FROM deliveries d
                INNER JOIN orders o ON o.id = d.order_id';
        $params = [];
        $clauses = $this->buildDateRangeClauses('d.assigned_at', $startDate, $endDate, $params);

        if ($clauses !== []) {
            $sql .= ' WHERE ' . implode(' AND ', $clauses);
        }

        $sql .= ' ORDER BY d.assigned_at DESC, d.id DESC';

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    public function getSalesReport(?string $startDate = null, ?string $endDate = null): array
    {
        $sql = "SELECT t.id, t.order_id, t.customer_id, t.amount, t.payment_status, t.confirmed_by, t.confirmed_at,
                       o.status AS order_status, o.delivery_name, o.delivery_phone, o.delivery_address_line,
                       o.delivery_barangay, o.delivery_city, o.created_at AS order_created_at
                FROM transactions t
                INNER JOIN orders o ON o.id = t.order_id";
        $params = [];
        $clauses = $this->buildDateRangeClauses('o.created_at', $startDate, $endDate, $params);

        if ($clauses !== []) {
            $sql .= ' WHERE ' . implode(' AND ', $clauses);
        }

        $sql .= ' ORDER BY o.created_at DESC, t.id DESC';

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    private function buildDateRangeClauses(string $column, ?string $startDate, ?string $endDate, array &$params): array
    {
        $clauses = [];

        if ($startDate !== null && $startDate !== '') {
            $clauses[] = $column . ' >= :start_date';
            $params['start_date'] = $startDate . ' 00:00:00';
        }

        if ($endDate !== null && $endDate !== '') {
            $clauses[] = $column . ' <= :end_date';
            $params['end_date'] = $endDate . ' 23:59:59';
        }

        return $clauses;
    }
}
