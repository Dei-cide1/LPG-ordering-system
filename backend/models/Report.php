<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../services/DeliveryScheduleService.php';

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

    public function getDeclaredReturnQuantityTotal(): int
    {
        return (int) $this->db->query(
            "SELECT COALESCE(SUM(oi.quantity), 0)
             FROM orders o
             INNER JOIN order_items oi ON oi.order_id = o.id
             WHERE o.status = 'Delivered'
               AND oi.unit_price > 0
               AND oi.purchase_type = 'EXCHANGE'"
        )->fetchColumn();
    }

    public function getConfirmedReturnedQuantityTotal(): int
    {
        return (int) $this->db->query(
            "SELECT COALESCE(SUM(returned_qty), 0)
             FROM orders
             WHERE return_status IN ('COMPLETE', 'MISSING')"
        )->fetchColumn();
    }

    public function getMissingReturnRecords(): array
    {
        $stmt = $this->db->query(
            "SELECT o.id AS order_id,
                    d.staff_id,
                    o.customer_id,
                    (
                        SELECT COALESCE(SUM(oi.quantity), 0)
                        FROM order_items oi
                        WHERE oi.order_id = o.id
                          AND oi.unit_price > 0
                          AND oi.purchase_type = 'EXCHANGE'
                    ) AS declared_return_qty,
                    o.returned_qty,
                    o.return_status,
                    o.returned_at,
                    o.returned_by,
                    d.delivered_at
             FROM orders o
             INNER JOIN deliveries d ON d.order_id = o.id
             WHERE o.return_status = 'MISSING'
             ORDER BY o.id DESC"
        );

        return $stmt->fetchAll();
    }

    public function getOrdersReport(?string $startDate = null, ?string $endDate = null): array
    {
        $scheduleStateSql = $this->scheduleStateSql('delivery_date', 'time_slot');
        $scheduleContextSql = $this->scheduleContextSql('status', 'delivery_date', 'time_slot');
        $sql = "SELECT id, customer_id, address_id, delivery_name, delivery_phone,
                       delivery_address_line, delivery_barangay, delivery_city,
                       status, delivery_date, time_slot, payment_method, total_amount, purchase_type,
                       {$scheduleStateSql} AS schedule_state,
                       {$scheduleContextSql} AS schedule_context,
                       CASE WHEN (
                           SELECT COALESCE(SUM(oi.quantity), 0)
                           FROM order_items oi
                           WHERE oi.order_id = orders.id
                             AND oi.unit_price > 0
                             AND oi.purchase_type = 'EXCHANGE'
                       ) > 0 THEN 1 ELSE 0 END AS requires_return,
                       (
                           SELECT COALESCE(SUM(oi.quantity), 0)
                           FROM order_items oi
                           WHERE oi.order_id = orders.id
                             AND oi.unit_price > 0
                             AND oi.purchase_type = 'EXCHANGE'
                       ) AS expected_return,
                       returned_qty, return_status, returned_at, returned_by,
                       created_at, updated_at
                FROM orders";
        $params = [];
        $clauses = $this->buildDateRangeDateClauses('delivery_date', $startDate, $endDate, $params);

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
        $scheduleStateSql = $this->scheduleStateSql('o.delivery_date', 'o.time_slot');
        $scheduleContextSql = $this->scheduleContextSql('o.status', 'o.delivery_date', 'o.time_slot');
        $sql = "SELECT d.id, d.order_id, d.staff_id, d.empty_received, d.assigned_at, d.started_at, d.delivered_at,
                       d.failed_at, d.failure_reason, d.failure_notes, d.notes,
                       o.status AS order_status, o.customer_id, o.delivery_name, o.delivery_phone,
                       o.delivery_address_line, o.delivery_barangay, o.delivery_city, o.delivery_date, o.time_slot, o.total_amount, o.purchase_type,
                       {$scheduleStateSql} AS schedule_state,
                       {$scheduleContextSql} AS schedule_context,
                       CASE WHEN (
                           SELECT COALESCE(SUM(oi.quantity), 0)
                           FROM order_items oi
                           WHERE oi.order_id = o.id
                             AND oi.unit_price > 0
                             AND oi.purchase_type = 'EXCHANGE'
                       ) > 0 THEN 1 ELSE 0 END AS requires_return,
                       (
                           SELECT COALESCE(SUM(oi.quantity), 0)
                           FROM order_items oi
                           WHERE oi.order_id = o.id
                             AND oi.unit_price > 0
                             AND oi.purchase_type = 'EXCHANGE'
                       ) AS expected_return,
                       o.returned_qty, o.return_status, o.returned_at, o.returned_by
                FROM deliveries d
                INNER JOIN orders o ON o.id = d.order_id";
        $params = [];
        $clauses = $this->buildDateRangeDateClauses('o.delivery_date', $startDate, $endDate, $params);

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

    private function buildDateRangeDateClauses(string $column, ?string $startDate, ?string $endDate, array &$params): array
    {
        $clauses = [];

        if ($startDate !== null && $startDate !== '') {
            $clauses[] = $column . ' >= :start_date';
            $params['start_date'] = $startDate;
        }

        if ($endDate !== null && $endDate !== '') {
            $clauses[] = $column . ' <= :end_date';
            $params['end_date'] = $endDate;
        }

        return $clauses;
    }

    private function scheduleStateSql(string $dateColumn, string $slotColumn): string
    {
        $isOverdueSql = DeliveryScheduleService::isOverdueSql($dateColumn, $slotColumn);
        $isCurrentSql = DeliveryScheduleService::isCurrentSql($dateColumn, $slotColumn);

        return "CASE
            WHEN {$isOverdueSql} = 1 THEN 'OVERDUE'
            WHEN {$isCurrentSql} = 1 THEN 'CURRENT'
            ELSE 'UPCOMING'
        END";
    }

    private function scheduleContextSql(string $statusColumn, string $dateColumn, string $slotColumn): string
    {
        $isOverdueSql = DeliveryScheduleService::isOverdueSql($dateColumn, $slotColumn);

        return "CASE
            WHEN {$isOverdueSql} <> 1 THEN 'NOT_OVERDUE'
            WHEN {$statusColumn} IN ('Pending', 'Assigned', 'Out for Delivery') THEN 'ACTIVE_BACKLOG'
            WHEN {$statusColumn} = 'Delivered' THEN 'HISTORICAL_DELIVERED'
            ELSE 'CLOSED'
        END";
    }
}
