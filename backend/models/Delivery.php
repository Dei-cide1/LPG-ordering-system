<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../services/DeliveryScheduleService.php';

class Delivery
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function assignOrUpdate(int $orderId, int $staffId, int $expectedEmptyQty = 0, ?string $notes = null): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO deliveries (order_id, staff_id, empty_received, expected_empty_qty, notes)
             VALUES (:order_id, :staff_id, :empty_received, :expected_empty_qty, :notes)
             ON DUPLICATE KEY UPDATE
                staff_id            = VALUES(staff_id),
                empty_received      = VALUES(empty_received),
                expected_empty_qty  = VALUES(expected_empty_qty),
                notes               = VALUES(notes),
                assigned_at         = NOW(),
                started_at          = NULL,
                delivered_at        = NULL,
                failed_at           = NULL,
                failure_reason      = NULL,
                failure_notes       = NULL'
        );
        $stmt->execute([
            'order_id'           => $orderId,
            'staff_id'           => $staffId,
            'empty_received'     => 0,
            'expected_empty_qty' => $expectedEmptyQty,
            'notes'              => $notes,
        ]);

        $deliveryId = (int) $this->db->lastInsertId();
        if ($deliveryId > 0) {
            return $deliveryId;
        }

        $delivery = $this->findByOrder($orderId);
        if ($delivery === null) {
            return 0; // Caller (service) must assert > 0
        }

        return (int) $delivery['id'];
    }

    public function getByStaff(int $staffId, ?array $statuses = null, ?int $limit = null, int $offset = 0): array
    {
        $isOverdueSql = DeliveryScheduleService::isOverdueSql('o.delivery_date', 'o.time_slot');
        $isCurrentSql = DeliveryScheduleService::isCurrentSql('o.delivery_date', 'o.time_slot');
        $slotSortSql = DeliveryScheduleService::slotSortCaseSql('o.time_slot');
        $statusPlaceholders = [];
        $statusParams = [];

        if ($statuses !== null && $statuses !== []) {
            foreach (array_values($statuses) as $index => $status) {
                $placeholder = ':status_' . $index;
                $statusPlaceholders[] = $placeholder;
                $statusParams[$placeholder] = $status;
            }
        }

        $deliveryIdPlaceholders = [];
        if ($limit !== null) {
            $idSql =
                'SELECT d.id
                 FROM deliveries d
                 INNER JOIN orders o ON o.id = d.order_id
                 WHERE d.staff_id = :staff_id';

            if ($statusPlaceholders !== []) {
                $idSql .= ' AND o.status IN (' . implode(', ', $statusPlaceholders) . ')';
            }

            $idSql .= '
                 ORDER BY ' . $isOverdueSql . ' DESC,
                          ' . $isCurrentSql . ' DESC,
                          o.delivery_date ASC,
                          ' . $slotSortSql . ' ASC,
                          d.assigned_at ASC,
                          d.id ASC
                 LIMIT :limit OFFSET :offset';

            $idStmt = $this->db->prepare($idSql);
            $idStmt->bindValue(':staff_id', $staffId, PDO::PARAM_INT);
            foreach ($statusParams as $placeholder => $value) {
                $idStmt->bindValue($placeholder, $value, PDO::PARAM_STR);
            }
            $idStmt->bindValue(':limit', $limit, PDO::PARAM_INT);
            $idStmt->bindValue(':offset', $offset, PDO::PARAM_INT);
            $idStmt->execute();

            $deliveryIds = array_map('intval', $idStmt->fetchAll(PDO::FETCH_COLUMN));
            if ($deliveryIds === []) {
                return [];
            }

            foreach (array_values($deliveryIds) as $index => $deliveryId) {
                $placeholder = ':delivery_id_' . $index;
                $deliveryIdPlaceholders[] = $placeholder;
            }
        }

        $sql =
            "SELECT d.id, d.order_id, d.staff_id, d.empty_received,
                    d.expected_empty_qty, d.actual_empty_qty, d.missing_empty_qty,
                    d.additional_charge, d.reconciliation_status,
                    d.assigned_at, d.started_at, d.delivered_at,
                    d.failed_at, d.failure_reason, d.failure_notes, d.notes,
                    o.order_number, o.status AS order_status, o.delivery_date, o.time_slot, o.total_amount, o.purchase_type,
                    (
                        SELECT COALESCE(SUM(expected_item.quantity), 0)
                        FROM order_items expected_item
                        WHERE expected_item.order_id = o.id
                          AND expected_item.unit_price > 0
                          AND expected_item.purchase_type = 'EXCHANGE'
                    ) AS expected_return,
                    o.cylinder_qty,
                    o.created_at AS order_created_at,
                    o.delivery_name, o.delivery_phone, o.delivery_address_line, o.delivery_barangay, o.delivery_city,
                    transaction.payment_status, cancellation.reason AS cancellation_reason,
                    item.id AS order_item_id, item.product_id, product.name AS product_name,
                    item.quantity, item.purchase_type AS item_purchase_type, item.return_empty, item.unit_price, item.subtotal
             FROM deliveries d
             INNER JOIN orders o ON o.id = d.order_id
             LEFT JOIN transactions transaction ON transaction.order_id = o.id
             LEFT JOIN cancellation_requests cancellation ON cancellation.order_id = o.id
             LEFT JOIN order_items item ON item.order_id = o.id
             LEFT JOIN products product ON product.id = item.product_id
             WHERE d.staff_id = :staff_id";

        if ($statusPlaceholders !== [] && $limit === null) {
            $sql .= ' AND o.status IN (' . implode(', ', $statusPlaceholders) . ')';
        }

        if ($deliveryIdPlaceholders !== []) {
            $sql .= ' AND d.id IN (' . implode(', ', $deliveryIdPlaceholders) . ')';
        }

        $sql .= '
             ORDER BY ' . $isOverdueSql . ' DESC,
                      ' . $isCurrentSql . ' DESC,
                      o.delivery_date ASC,
                      ' . $slotSortSql . ' ASC,
                      d.assigned_at ASC,
                      d.id ASC,
                      item.id ASC';

        $stmt = $this->db->prepare($sql);
        $stmt->bindValue(':staff_id', $staffId, PDO::PARAM_INT);
        if ($statusPlaceholders !== [] && $limit === null) {
            foreach ($statusParams as $placeholder => $value) {
                $stmt->bindValue($placeholder, $value, PDO::PARAM_STR);
            }
        }
        foreach ($deliveryIdPlaceholders as $index => $placeholder) {
            $stmt->bindValue($placeholder, $deliveryIds[$index], PDO::PARAM_INT);
        }
        $stmt->execute();

        return $stmt->fetchAll();
    }

    public function getAll(?int $limit = null, int $offset = 0, ?int $staffId = null): array
    {
        $sql =
            'SELECT d.id, d.order_id, d.staff_id, d.empty_received, d.assigned_at, d.started_at, d.delivered_at,
                    d.failed_at, d.failure_reason, d.failure_notes, d.notes,
                    o.status AS order_status, o.delivery_date, o.time_slot, o.total_amount, o.created_at AS order_created_at,
                    o.order_number
             FROM deliveries d
             INNER JOIN orders o ON o.id = d.order_id';
        if ($staffId !== null) {
            $sql .= ' WHERE d.staff_id = :staff_id';
        }
        $sql .= ' ORDER BY d.assigned_at DESC, d.id DESC';
        $stmt = $this->db->prepare($limit !== null ? $sql . ' LIMIT :limit OFFSET :offset' : $sql);
        if ($staffId !== null) {
            $stmt->bindValue(':staff_id', $staffId, PDO::PARAM_INT);
        }
        if ($limit !== null) {
            $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
            $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        }
        $stmt->execute();

        return $stmt->fetchAll();
    }

    public function findByOrder(int $orderId): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, order_id, staff_id, empty_received,
                    expected_empty_qty, actual_empty_qty, missing_empty_qty,
                    additional_charge, reconciliation_status,
                    assigned_at, started_at, delivered_at,
                    failed_at, failure_reason, failure_notes, notes
             FROM deliveries
             WHERE order_id = :order_id
             LIMIT 1'
        );
        $stmt->execute(['order_id' => $orderId]);
        $delivery = $stmt->fetch();

        return $delivery ?: null;
    }

    public function findByOrderAndStaff(int $orderId, int $staffId): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT d.id, d.order_id, d.staff_id, d.empty_received,
                    d.expected_empty_qty, d.actual_empty_qty, d.missing_empty_qty,
                    d.additional_charge, d.reconciliation_status,
                    d.assigned_at, d.started_at, d.delivered_at,
                    d.failed_at, d.failure_reason, d.failure_notes, d.notes,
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

    public function complete(int $deliveryId): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE deliveries
             SET delivered_at = NOW()
             WHERE id = :delivery_id'
        );
        $stmt->execute([
            'delivery_id' => $deliveryId,
        ]);

        return $stmt->rowCount() > 0;
    }

    public function completeWithReconciliation(
        int $deliveryId,
        int $actualEmptyQty,
        int $missingEmptyQty,
        float $additionalCharge
    ): bool {
        $reconciliationStatus = $missingEmptyQty > 0 ? 'RECONCILED' : 'NONE';

        $stmt = $this->db->prepare(
            'UPDATE deliveries
             SET delivered_at          = NOW(),
                 actual_empty_qty      = :actual_empty_qty,
                 missing_empty_qty     = :missing_empty_qty,
                 additional_charge     = :additional_charge,
                 reconciliation_status = :reconciliation_status
             WHERE id = :delivery_id'
        );
        $stmt->execute([
            'delivery_id'           => $deliveryId,
            'actual_empty_qty'      => $actualEmptyQty,
            'missing_empty_qty'     => $missingEmptyQty,
            'additional_charge'     => $additionalCharge,
            'reconciliation_status' => $reconciliationStatus,
        ]);

        return $stmt->rowCount() > 0;
    }

    public function fail(int $deliveryId, string $failureReason, ?string $failureNotes): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE deliveries
             SET failed_at = NOW(),
                 failure_reason = :failure_reason,
                 failure_notes = :failure_notes
             WHERE id = :delivery_id
               AND failed_at IS NULL
               AND delivered_at IS NULL'
        );
        $stmt->execute([
            'delivery_id' => $deliveryId,
            'failure_reason' => $failureReason,
            'failure_notes' => $failureNotes,
        ]);

        return $stmt->rowCount() > 0;
    }
}
