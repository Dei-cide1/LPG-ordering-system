<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class Delivery
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function assign(int $orderId, int $staffId, ?string $notes = null): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO deliveries (order_id, staff_id, empty_received, notes)
             VALUES (:order_id, :staff_id, :empty_received, :notes)'
        );
        $stmt->execute([
            'order_id' => $orderId,
            'staff_id' => $staffId,
            'empty_received' => 0,
            'notes' => $notes,
        ]);

        return (int) $this->db->lastInsertId();
    }

    public function getByStaff(int $staffId, ?array $statuses = null, ?int $limit = null, int $offset = 0): array
    {
        $sql =
            'SELECT d.id, d.order_id, d.staff_id, d.empty_received, d.assigned_at, d.started_at, d.delivered_at, d.notes,
                    o.status AS order_status, o.time_slot, o.total_amount, o.created_at AS order_created_at,
                    customer.name AS customer_name, customer.contact_number,
                    address.label AS address_label, address.house_street, address.city,
                    transaction.payment_status, cancellation.reason AS cancellation_reason,
                    item.id AS order_item_id, item.product_id, product.name AS product_name,
                    item.quantity, item.return_empty, item.unit_price, item.subtotal
             FROM deliveries d
             INNER JOIN orders o ON o.id = d.order_id
             INNER JOIN users customer ON customer.id = o.customer_id
             INNER JOIN customer_addresses address ON address.id = o.address_id
             LEFT JOIN transactions transaction ON transaction.order_id = o.id
             LEFT JOIN cancellation_requests cancellation ON cancellation.order_id = o.id
             LEFT JOIN order_items item ON item.order_id = o.id
             LEFT JOIN products product ON product.id = item.product_id
             WHERE d.staff_id = :staff_id';
        $params = ['staff_id' => $staffId];

        if ($statuses !== null && $statuses !== []) {
            $placeholders = [];

            foreach (array_values($statuses) as $index => $status) {
                $placeholder = ':status_' . $index;
                $placeholders[] = $placeholder;
                $params['status_' . $index] = $status;
            }

            $sql .= ' AND o.status IN (' . implode(', ', $placeholders) . ')';
        }

        $sql .= '
             ORDER BY d.assigned_at ASC, d.id ASC, item.id ASC';
        $stmt = $this->db->prepare($limit !== null ? $sql . ' LIMIT :limit OFFSET :offset' : $sql);
        $stmt->bindValue(':staff_id', $staffId, PDO::PARAM_INT);
        foreach ($params as $key => $value) {
            if ($key === 'staff_id') {
                continue;
            }

            $stmt->bindValue(':' . $key, $value, PDO::PARAM_STR);
        }
        if ($limit !== null) {
            $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
            $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        }
        $stmt->execute();

        return $stmt->fetchAll();
    }

    public function getAll(?int $limit = null, int $offset = 0): array
    {
        $sql =
            'SELECT d.id, d.order_id, d.staff_id, d.empty_received, d.assigned_at, d.started_at, d.delivered_at, d.notes,
                    o.status AS order_status, o.time_slot, o.total_amount, o.created_at AS order_created_at
             FROM deliveries d
             INNER JOIN orders o ON o.id = d.order_id
             ORDER BY d.assigned_at DESC, d.id DESC';
        $stmt = $this->db->prepare($limit !== null ? $sql . ' LIMIT :limit OFFSET :offset' : $sql);
        if ($limit !== null) {
            $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
            $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        }
        $stmt->execute();

        return $stmt->fetchAll();
    }

    public function existsByOrder(int $orderId): bool
    {
        $stmt = $this->db->prepare(
            'SELECT id
             FROM deliveries
             WHERE order_id = :order_id
             LIMIT 1'
        );
        $stmt->execute(['order_id' => $orderId]);

        return (bool) $stmt->fetch();
    }

    public function hasActiveOutForDelivery(int $staffId): bool
    {
        $stmt = $this->db->prepare(
            "SELECT d.id
             FROM deliveries d
             INNER JOIN orders o ON o.id = d.order_id
             WHERE d.staff_id = :staff_id
               AND o.status = 'Out for Delivery'
             LIMIT 1"
        );
        $stmt->execute(['staff_id' => $staffId]);

        return (bool) $stmt->fetch();
    }

    public function findByOrderAndStaff(int $orderId, int $staffId): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT d.id, d.order_id, d.staff_id, d.empty_received, d.assigned_at, d.started_at, d.delivered_at, d.notes,
                    o.status AS order_status
             FROM deliveries d
             INNER JOIN orders o ON o.id = d.order_id
             WHERE d.order_id = :order_id AND d.staff_id = :staff_id
             LIMIT 1'
        );
        $stmt->execute([
            'order_id' => $orderId,
            'staff_id' => $staffId,
        ]);
        $delivery = $stmt->fetch();

        return $delivery ?: null;
    }
    public function getNextAssignedForStaff(int $staffId): ?array
    {
        $stmt = $this->db->prepare(
            "SELECT d.id, d.order_id, d.staff_id, d.assigned_at
             FROM deliveries d
             INNER JOIN orders o ON o.id = d.order_id
             WHERE d.staff_id = :staff_id
               AND o.status = 'Assigned'
             ORDER BY d.assigned_at ASC, d.id ASC
             LIMIT 1"
        );
        $stmt->execute(['staff_id' => $staffId]);
        $delivery = $stmt->fetch();

        return $delivery ?: null;
    }

    public function start(int $deliveryId): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE deliveries
             SET started_at = NOW()
             WHERE id = :delivery_id AND started_at IS NULL'
        );
        $stmt->execute(['delivery_id' => $deliveryId]);

        return $stmt->rowCount() > 0;
    }

    public function complete(int $deliveryId, bool $emptyReceived): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE deliveries
             SET empty_received = :empty_received, delivered_at = NOW()
             WHERE id = :delivery_id'
        );
        $stmt->execute([
            'delivery_id' => $deliveryId,
            'empty_received' => $emptyReceived ? 1 : 0,
        ]);

        return $stmt->rowCount() > 0;
    }
}
