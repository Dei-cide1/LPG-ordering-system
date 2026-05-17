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
            'INSERT INTO orders (
                customer_id,
                address_id,
                delivery_name,
                delivery_phone,
                delivery_address_line,
                delivery_barangay,
                delivery_city,
                status,
                delivery_date,
                time_slot,
                payment_method,
                total_amount,
                purchase_type,
                cylinder_qty,
                requires_return,
                returned_qty,
                return_status,
                returned_at,
                returned_by
             ) VALUES (
                :customer_id,
                :address_id,
                :delivery_name,
                :delivery_phone,
                :delivery_address_line,
                :delivery_barangay,
                :delivery_city,
                :status,
                :delivery_date,
                :time_slot,
                :payment_method,
                :total_amount,
                :purchase_type,
                :cylinder_qty,
                :requires_return,
                :returned_qty,
                :return_status,
                :returned_at,
                :returned_by
             )'
        );

        $stmt->execute([
            'customer_id' => (int) $data['customer_id'],
            'address_id' => (int) $data['address_id'],
            'delivery_name' => $data['delivery_name'],
            'delivery_phone' => $data['delivery_phone'],
            'delivery_address_line' => $data['delivery_address_line'],
            'delivery_barangay' => $data['delivery_barangay'],
            'delivery_city' => $data['delivery_city'],
            'status' => $data['status'] ?? 'Pending',
            'delivery_date' => $data['delivery_date'],
            'time_slot' => $data['time_slot'],
            'payment_method' => $data['payment_method'] ?? 'Cash on Delivery',
            'total_amount' => $data['total_amount'],
            'purchase_type' => $data['purchase_type'],
            'cylinder_qty' => (int) ($data['cylinder_qty'] ?? 0),
            'requires_return' => !empty($data['requires_return']) ? 1 : 0,
            'returned_qty' => (int) ($data['returned_qty'] ?? 0),
            'return_status' => $data['return_status'] ?? 'COMPLETE',
            'returned_at' => $data['returned_at'] ?? null,
            'returned_by' => $data['returned_by'] ?? null,
        ]);

        $orderId = (int) $this->db->lastInsertId();
        $this->assignOrderNumber($orderId);

        return $orderId;
    }

    public function assignOrderNumber(int $orderId): string
    {
        $stmt = $this->db->prepare('SELECT created_at FROM orders WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $orderId]);
        $row = $stmt->fetch();
        $datePart = $row ? date('Ymd', strtotime((string) $row['created_at'])) : date('Ymd');
        $orderNumber = sprintf('ORD-%s-%04d', $datePart, $orderId);

        $update = $this->db->prepare('UPDATE orders SET order_number = :order_number WHERE id = :id AND order_number IS NULL');
        $update->execute(['order_number' => $orderNumber, 'id' => $orderId]);

        return $orderNumber;
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, order_number, customer_id, address_id, delivery_name, delivery_phone,
                    delivery_address_line, delivery_barangay, delivery_city,
                    status, delivery_date, time_slot, payment_method, total_amount,
                    purchase_type, cylinder_qty, requires_return, returned_qty, return_status,
                    returned_at, returned_by,
                    created_at, updated_at
             FROM orders
             WHERE id = :id
             LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $order = $stmt->fetch();

        return $order ?: null;
    }

    public function findByIdForUpdate(int $id): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, order_number, customer_id, address_id, delivery_name, delivery_phone,
                    delivery_address_line, delivery_barangay, delivery_city,
                    status, delivery_date, time_slot, payment_method, total_amount,
                    purchase_type, cylinder_qty, requires_return, returned_qty, return_status,
                    returned_at, returned_by,
                    created_at, updated_at
             FROM orders
             WHERE id = :id
             LIMIT 1
             FOR UPDATE'
        );
        $stmt->execute(['id' => $id]);
        $order = $stmt->fetch();

        return $order ?: null;
    }

    public function getByCustomerId(int $customerId, ?int $limit = null, int $offset = 0): array
    {
        $sql =
            'SELECT id, order_number, customer_id, address_id, delivery_name, delivery_phone,
                    delivery_address_line, delivery_barangay, delivery_city,
                    status, delivery_date, time_slot, payment_method, total_amount,
                    purchase_type, cylinder_qty, requires_return, returned_qty, return_status,
                    returned_at, returned_by,
                    created_at, updated_at
             FROM orders
             WHERE customer_id = :customer_id
             ORDER BY id DESC';

        $stmt = $this->db->prepare($limit !== null ? $sql . ' LIMIT :limit OFFSET :offset' : $sql);
        $stmt->bindValue(':customer_id', $customerId, PDO::PARAM_INT);
        if ($limit !== null) {
            $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
            $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        }
        $stmt->execute();

        return $stmt->fetchAll();
    }

    public function getDeliveredByCustomer(int $customerId): array
    {
        $stmt = $this->db->prepare(
            "SELECT id, order_number, customer_id, address_id, delivery_name, delivery_phone,
                    delivery_address_line, delivery_barangay, delivery_city,
                    status, delivery_date, time_slot, payment_method, total_amount,
                    purchase_type, cylinder_qty, requires_return, returned_qty, return_status,
                    returned_at, returned_by,
                    created_at, updated_at
             FROM orders
             WHERE customer_id = :customer_id
               AND status = 'Delivered'
             ORDER BY id ASC"
        );
        $stmt->execute(['customer_id' => $customerId]);

        return $stmt->fetchAll();
    }

    public function getDeliveredWithRewardsByCustomer(int $customerId): array
    {
        $stmt = $this->db->prepare(
            "SELECT o.id, o.order_number, o.delivery_date, o.created_at,
                    SUM(oi.quantity) as reward_quantity,
                    GROUP_CONCAT(p.name SEPARATOR ', ') as reward_items
             FROM orders o
             INNER JOIN order_items oi ON oi.order_id = o.id
             INNER JOIN products p ON p.id = oi.product_id
             WHERE o.customer_id = :customer_id
               AND o.status = 'Delivered'
               AND p.is_reward = 1
             GROUP BY o.id
             ORDER BY o.id DESC"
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

    public function getAll(?int $limit = null, int $offset = 0): array
    {
        $sql =
            'SELECT orders.id, orders.order_number, orders.customer_id, orders.address_id,
                    orders.delivery_name, orders.delivery_phone,
                    delivery_address_line, delivery_barangay, delivery_city,
                    status, delivery_date, time_slot, payment_method, total_amount,
                    purchase_type, cylinder_qty, requires_return, returned_qty, return_status,
                    returned_at, returned_by, d.staff_id AS assigned_staff_id,
                    orders.created_at, orders.updated_at
             FROM orders
             LEFT JOIN deliveries d ON d.order_id = orders.id
             ORDER BY orders.id DESC';
        $stmt = $this->db->prepare($limit !== null ? $sql . ' LIMIT :limit OFFSET :offset' : $sql);
        if ($limit !== null) {
            $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
            $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        }
        $stmt->execute();

        return $stmt->fetchAll();
    }

    /**
     * Server-side filtered + paginated order query for admin order history.
     * Supports search by order_number, id, delivery_name, delivery_phone, customer_id.
     * Supports filter by status, delivery_date range, time_slot, purchase_type.
     */
    public function getAllFiltered(array $filters, int $limit, int $offset): array
    {
        $where = $this->buildFilterConditions($filters);
        $sql = 'SELECT o.id, o.order_number, o.customer_id, o.address_id,
                       o.delivery_name, o.delivery_phone,
                       o.delivery_address_line, o.delivery_barangay, o.delivery_city,
                       o.status, o.delivery_date, o.time_slot, o.payment_method, o.total_amount,
                       o.purchase_type, o.cylinder_qty, o.requires_return, o.returned_qty, o.return_status,
                       o.returned_at, o.returned_by, d.staff_id AS assigned_staff_id,
                       t.id AS transaction_id, t.transaction_number, t.payment_status,
                       TRIM(CONCAT_WS(\' \', u.first_name, NULLIF(u.middle_name, \'\'), u.last_name)) AS customer_name, u.email AS customer_email,
                       o.created_at, o.updated_at
                FROM orders o
                LEFT JOIN deliveries d ON d.order_id = o.id
                LEFT JOIN transactions t ON t.order_id = o.id
                LEFT JOIN users u ON u.id = o.customer_id'
            . ($where['clause'] !== '' ? ' WHERE ' . $where['clause'] : '')
            . ' ORDER BY o.id DESC LIMIT :limit OFFSET :offset';

        $stmt = $this->db->prepare($sql);
        foreach ($where['params'] as $key => $val) {
            $stmt->bindValue($key, $val);
        }
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        return $stmt->fetchAll();
    }

    public function countAllFiltered(array $filters): int
    {
        $where = $this->buildFilterConditions($filters);
        $sql = 'SELECT COUNT(*) AS total FROM orders o'
            . ($where['clause'] !== '' ? ' WHERE ' . $where['clause'] : '');

        $stmt = $this->db->prepare($sql);
        foreach ($where['params'] as $key => $val) {
            $stmt->bindValue($key, $val);
        }
        $stmt->execute();
        $row = $stmt->fetch();

        return (int) ($row['total'] ?? 0);
    }

    private function buildFilterConditions(array $filters): array
    {
        $conditions = [];
        $params = [];

        $query = trim((string) ($filters['q'] ?? ''));
        if ($query !== '') {
            $conditions[] = '(o.order_number LIKE :q_like OR CAST(o.id AS CHAR) = :q_exact OR o.delivery_name LIKE :q_name OR o.delivery_phone LIKE :q_phone OR CAST(o.customer_id AS CHAR) = :q_cust)';
            $params[':q_like'] = '%' . $query . '%';
            $params[':q_exact'] = $query;
            $params[':q_name'] = '%' . $query . '%';
            $params[':q_phone'] = '%' . $query . '%';
            $params[':q_cust'] = $query;
        }

        $status = trim((string) ($filters['status'] ?? ''));
        if ($status !== '') {
            $conditions[] = 'o.status = :status';
            $params[':status'] = $status;
        }

        $timeSlot = trim((string) ($filters['time_slot'] ?? ''));
        if ($timeSlot !== '') {
            $conditions[] = 'o.time_slot = :time_slot';
            $params[':time_slot'] = $timeSlot;
        }

        $purchaseType = trim((string) ($filters['purchase_type'] ?? ''));
        if ($purchaseType !== '') {
            $conditions[] = 'o.purchase_type = :purchase_type';
            $params[':purchase_type'] = $purchaseType;
        }

        $startDate = trim((string) ($filters['start_date'] ?? ''));
        if ($startDate !== '') {
            $conditions[] = 'o.delivery_date >= :start_date';
            $params[':start_date'] = $startDate;
        }

        $endDate = trim((string) ($filters['end_date'] ?? ''));
        if ($endDate !== '') {
            $conditions[] = 'o.delivery_date <= :end_date';
            $params[':end_date'] = $endDate;
        }

        return [
            'clause' => implode(' AND ', $conditions),
            'params' => $params,
        ];
    }

    public function getDashboardTodayMetrics(): array
    {
        $stmt = $this->db->prepare(
            "SELECT
                SUM(CASE WHEN DATE(o.created_at) = CURDATE() THEN 1 ELSE 0 END) AS total_orders,
                SUM(CASE
                    WHEN o.status = 'Delivered'
                        AND d.delivered_at IS NOT NULL
                        AND DATE(d.delivered_at) = CURDATE()
                    THEN 1
                    ELSE 0
                END) AS delivered,
                SUM(CASE
                    WHEN o.status = 'Delivered'
                        AND d.delivered_at IS NOT NULL
                        AND DATE(d.delivered_at) = CURDATE()
                    THEN o.total_amount
                    ELSE 0
                END) AS revenue
             FROM orders o
             LEFT JOIN deliveries d ON d.order_id = o.id"
        );
        $stmt->execute();
        $row = $stmt->fetch();

        return [
            'total_orders' => (int) ($row['total_orders'] ?? 0),
            'delivered' => (int) ($row['delivered'] ?? 0),
            'revenue' => (float) ($row['revenue'] ?? 0),
        ];
    }

    public function countPendingUnassigned(): int
    {
        $stmt = $this->db->prepare(
            "SELECT COUNT(DISTINCT o.id) AS total
             FROM orders o
             LEFT JOIN deliveries d ON d.order_id = o.id
             WHERE o.status = 'Pending'
                OR d.staff_id IS NULL"
        );
        $stmt->execute();
        $row = $stmt->fetch();

        return (int) ($row['total'] ?? 0);
    }

    public function getDashboardRecentOrders(int $limit = 5): array
    {
        $normalizedLimit = max(1, min($limit, 10));
        $stmt = $this->db->prepare(
            'SELECT o.id, o.order_number, o.delivery_name AS customer_name, o.status, o.delivery_date, o.time_slot, o.total_amount, o.created_at
             FROM orders o
             ORDER BY o.created_at DESC, o.id DESC
             LIMIT :limit'
        );
        $stmt->bindValue(':limit', $normalizedLimit, PDO::PARAM_INT);
        $stmt->execute();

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

    public function markFailed(int $orderId): bool
    {
        $stmt = $this->db->prepare(
            "UPDATE orders
             SET status = 'Failed'
             WHERE id = :id
               AND status = 'Out for Delivery'"
        );
        $stmt->execute(['id' => $orderId]);

        return $stmt->rowCount() > 0;
    }

    public function updateCylinderReturn(int $orderId, int $returnedQty, string $returnStatus, int $returnedBy): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE orders
             SET returned_qty = :returned_qty,
                 return_status = :return_status,
                 returned_at = NOW(),
                 returned_by = :returned_by
             WHERE id = :id
               AND return_status = \'PENDING\''
        );
        $stmt->execute([
            'id' => $orderId,
            'returned_qty' => $returnedQty,
            'return_status' => $returnStatus,
            'returned_by' => $returnedBy,
        ]);

        return $stmt->rowCount() > 0;
    }

}
