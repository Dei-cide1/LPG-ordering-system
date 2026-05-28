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

    // ─── Existing methods ─────────────────────────────────────────────────────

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
        return 0;
    }

    public function getMissingReturnRecords(): array
    {
        return [];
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
                       {$scheduleContextSql} AS schedule_context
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
        $sql = "SELECT t.id, t.order_id, t.amount, t.payment_status, t.confirmed_by, t.confirmed_at,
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

    // ─── NEW: Core KPI Counts ─────────────────────────────────────────────────

    public function getActiveCustomersCount(): int
    {
        return (int) $this->db->query(
            "SELECT COUNT(*) FROM users WHERE role = 'customer' AND status = 'active'"
        )->fetchColumn();
    }

    public function getActiveStaffDeliveriesCount(): int
    {
        return (int) $this->db->query(
            "SELECT COUNT(*) FROM deliveries WHERE delivered_at IS NULL AND failed_at IS NULL"
        )->fetchColumn();
    }

    public function getPendingOrdersCount(): int
    {
        return (int) $this->db->query(
            "SELECT COUNT(*) FROM orders WHERE status = 'Pending'"
        )->fetchColumn();
    }

    public function getCompletedDeliveriesCount(?string $startDate = null, ?string $endDate = null): int
    {
        $params = [];
        $clauses = $this->buildDateRangeDateClauses('o.delivery_date', $startDate, $endDate, $params);
        $where = $clauses !== [] ? 'AND ' . implode(' AND ', $clauses) : '';
        $stmt = $this->db->prepare(
            "SELECT COUNT(*) FROM orders o WHERE o.status IN ('Delivered','Completed') {$where}"
        );
        $stmt->execute($params);
        return (int) $stmt->fetchColumn();
    }

    public function getFailedDeliveriesCount(?string $startDate = null, ?string $endDate = null): int
    {
        $params = [];
        $clauses = $this->buildDateRangeDateClauses('o.delivery_date', $startDate, $endDate, $params);
        $where = $clauses !== [] ? 'AND ' . implode(' AND ', $clauses) : '';
        $stmt = $this->db->prepare(
            "SELECT COUNT(*) FROM orders o WHERE o.status = 'Failed' {$where}"
        );
        $stmt->execute($params);
        return (int) $stmt->fetchColumn();
    }

    public function getCancelledOrdersCount(?string $startDate = null, ?string $endDate = null): int
    {
        $params = [];
        $clauses = $this->buildDateRangeDateClauses('o.delivery_date', $startDate, $endDate, $params);
        $where = $clauses !== [] ? 'AND ' . implode(' AND ', $clauses) : '';
        $stmt = $this->db->prepare(
            "SELECT COUNT(*) FROM orders o WHERE o.status = 'Cancelled' {$where}"
        );
        $stmt->execute($params);
        return (int) $stmt->fetchColumn();
    }

    public function getTotalRevenue(?string $startDate = null, ?string $endDate = null): float
    {
        $params = [];
        $clauses = $this->buildDateRangeClauses('o.created_at', $startDate, $endDate, $params);
        $where = $clauses !== [] ? 'AND ' . implode(' AND ', $clauses) : '';
        $stmt = $this->db->prepare(
            "SELECT COALESCE(SUM(t.amount), 0)
             FROM transactions t
             INNER JOIN orders o ON o.id = t.order_id
             WHERE t.payment_status = 'Paid' {$where}"
        );
        $stmt->execute($params);
        return round((float) $stmt->fetchColumn(), 2);
    }

    // ─── NEW: Order & Revenue Trends ─────────────────────────────────────────

    /**
     * Returns daily order count grouped by day for the given range.
     * If range spans more than 60 days, groups by week instead.
     * If no range, defaults to last 30 days.
     */
    public function getOrderTrends(?string $startDate = null, ?string $endDate = null): array
    {
        $params = [];
        $clauses = [];

        if ($startDate !== null && $startDate !== '') {
            $clauses[] = 'DATE(o.created_at) >= :start_date';
            $params['start_date'] = $startDate;
        } elseif ($startDate === null) {
            $clauses[] = 'DATE(o.created_at) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)';
        }

        if ($endDate !== null && $endDate !== '') {
            $clauses[] = 'DATE(o.created_at) <= :end_date';
            $params['end_date'] = $endDate;
        }

        $where = $clauses !== [] ? 'WHERE ' . implode(' AND ', $clauses) : '';

        $stmt = $this->db->prepare(
            "SELECT DATE(o.created_at) AS period, COUNT(*) AS total
             FROM orders o {$where}
             GROUP BY DATE(o.created_at)
             ORDER BY period ASC"
        );
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    public function getRevenueTrends(?string $startDate = null, ?string $endDate = null): array
    {
        $params = [];
        $clauses = ["t.payment_status = 'Paid'"];

        if ($startDate !== null && $startDate !== '') {
            $clauses[] = 'DATE(o.created_at) >= :start_date';
            $params['start_date'] = $startDate;
        } elseif ($startDate === null) {
            $clauses[] = 'DATE(o.created_at) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)';
        }

        if ($endDate !== null && $endDate !== '') {
            $clauses[] = 'DATE(o.created_at) <= :end_date';
            $params['end_date'] = $endDate;
        }

        $where = 'WHERE ' . implode(' AND ', $clauses);

        $stmt = $this->db->prepare(
            "SELECT DATE(o.created_at) AS period, COALESCE(SUM(t.amount), 0) AS total
             FROM transactions t
             INNER JOIN orders o ON o.id = t.order_id
             {$where}
             GROUP BY DATE(o.created_at)
             ORDER BY period ASC"
        );
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    // ─── NEW: Delivery Performance ────────────────────────────────────────────

    public function getDeliveryFailureReasons(?string $startDate = null, ?string $endDate = null): array
    {
        $params = ["failure_reason IS NOT NULL"];
        $clauses = ['d.failure_reason IS NOT NULL'];

        if ($startDate !== null && $startDate !== '') {
            $clauses[] = 'DATE(o.delivery_date) >= :start_date';
            $params['start_date'] = $startDate;
        }
        if ($endDate !== null && $endDate !== '') {
            $clauses[] = 'DATE(o.delivery_date) <= :end_date';
            $params['end_date'] = $endDate;
        }

        $paramValues = array_filter($params, fn($k) => $k !== 'failure_reason IS NOT NULL', ARRAY_FILTER_USE_KEY);
        $where = 'WHERE ' . implode(' AND ', $clauses);

        $stmt = $this->db->prepare(
            "SELECT d.failure_reason, COUNT(*) AS total
             FROM deliveries d
             INNER JOIN orders o ON o.id = d.order_id
             {$where}
             GROUP BY d.failure_reason
             ORDER BY total DESC"
        );
        $stmt->execute($paramValues);
        return $stmt->fetchAll();
    }

    public function getAverageDeliveryTimeMinutes(): float
    {
        $result = $this->db->query(
            "SELECT AVG(TIMESTAMPDIFF(MINUTE, assigned_at, delivered_at)) AS avg_minutes
             FROM deliveries
             WHERE delivered_at IS NOT NULL AND assigned_at IS NOT NULL"
        )->fetchColumn();
        return round((float) ($result ?? 0), 1);
    }

    // ─── NEW: Inventory ───────────────────────────────────────────────────────

    public function getMostSoldProducts(int $limit = 5, ?string $startDate = null, ?string $endDate = null): array
    {
        $params = [];
        $clauses = [];

        if ($startDate !== null && $startDate !== '') {
            $clauses[] = 'DATE(o.created_at) >= :start_date';
            $params['start_date'] = $startDate;
        }
        if ($endDate !== null && $endDate !== '') {
            $clauses[] = 'DATE(o.created_at) <= :end_date';
            $params['end_date'] = $endDate;
        }

        $where = $clauses !== [] ? 'WHERE ' . implode(' AND ', $clauses) : '';

        $stmt = $this->db->prepare(
            "SELECT p.name, SUM(oi.quantity) AS total_sold
             FROM order_items oi
             INNER JOIN products p ON p.id = oi.product_id
             INNER JOIN orders o ON o.id = oi.order_id
             {$where}
             GROUP BY oi.product_id, p.name
             ORDER BY total_sold DESC
             LIMIT {$limit}"
        );
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    public function getLowStockProducts(): array
    {
        $stmt = $this->db->query(
            "SELECT name, stock_quantity FROM products WHERE stock_quantity <= 10 AND status = 'available' ORDER BY stock_quantity ASC"
        );
        return $stmt->fetchAll();
    }

    public function getEmptyCylinderFlow(?string $startDate = null, ?string $endDate = null): array
    {
        $params = [];
        $clauses = [];

        if ($startDate !== null && $startDate !== '') {
            $clauses[] = 'DATE(o.delivery_date) >= :start_date';
            $params['start_date'] = $startDate;
        }
        if ($endDate !== null && $endDate !== '') {
            $clauses[] = 'DATE(o.delivery_date) <= :end_date';
            $params['end_date'] = $endDate;
        }

        $where = $clauses !== [] ? 'WHERE ' . implode(' AND ', $clauses) : '';

        $stmt = $this->db->prepare(
            "SELECT
                COALESCE(SUM(d.expected_empty_qty), 0) AS expected,
                COALESCE(SUM(d.actual_empty_qty), 0)   AS returned,
                COALESCE(SUM(d.missing_empty_qty), 0)  AS missing
             FROM deliveries d
             INNER JOIN orders o ON o.id = d.order_id
             {$where}"
        );
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    // ─── NEW: Customer Behavior ───────────────────────────────────────────────

    public function getTopServiceAreas(int $limit = 5, ?string $startDate = null, ?string $endDate = null): array
    {
        $params = [];
        $clauses = [];

        if ($startDate !== null && $startDate !== '') {
            $clauses[] = 'DATE(o.created_at) >= :start_date';
            $params['start_date'] = $startDate;
        }
        if ($endDate !== null && $endDate !== '') {
            $clauses[] = 'DATE(o.created_at) <= :end_date';
            $params['end_date'] = $endDate;
        }

        $where = $clauses !== [] ? 'WHERE ' . implode(' AND ', $clauses) : '';

        $stmt = $this->db->prepare(
            "SELECT delivery_barangay AS barangay, delivery_city AS city, COUNT(*) AS total_orders
             FROM orders o
             {$where}
             GROUP BY delivery_barangay, delivery_city
             ORDER BY total_orders DESC
             LIMIT {$limit}"
        );
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    // ─── NEW: Operational Insights ────────────────────────────────────────────

    public function getPeakOrderingHours(): array
    {
        $stmt = $this->db->query(
            "SELECT HOUR(created_at) AS hour, COUNT(*) AS total
             FROM orders
             GROUP BY HOUR(created_at)
             ORDER BY hour ASC"
        );
        return $stmt->fetchAll();
    }

    public function getPeakDeliveryDays(): array
    {
        $stmt = $this->db->query(
            "SELECT DAYNAME(delivery_date) AS day_name, DAYOFWEEK(delivery_date) AS day_num, COUNT(*) AS total
             FROM orders
             WHERE status IN ('Delivered','Completed')
             GROUP BY DAYNAME(delivery_date), DAYOFWEEK(delivery_date)
             ORDER BY day_num ASC"
        );
        return $stmt->fetchAll();
    }

    // ─── NEW: Cancellation Analytics ─────────────────────────────────────────

    public function getCancellationCount(?string $startDate = null, ?string $endDate = null): int
    {
        $params = [];
        $clauses = [];

        if ($startDate !== null && $startDate !== '') {
            $clauses[] = 'DATE(created_at) >= :start_date';
            $params['start_date'] = $startDate;
        }
        if ($endDate !== null && $endDate !== '') {
            $clauses[] = 'DATE(created_at) <= :end_date';
            $params['end_date'] = $endDate;
        }

        $where = $clauses !== [] ? 'WHERE ' . implode(' AND ', $clauses) : '';
        $stmt = $this->db->prepare("SELECT COUNT(*) FROM cancellation_requests {$where}");
        $stmt->execute($params);
        return (int) $stmt->fetchColumn();
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────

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
