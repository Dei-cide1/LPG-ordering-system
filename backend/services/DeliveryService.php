<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../models/Delivery.php';
require_once __DIR__ . '/../models/Order.php';
require_once __DIR__ . '/OrderService.php';
require_once __DIR__ . '/DeliveryScheduleService.php';
require_once __DIR__ . '/TransactionService.php';

class DeliveryService
{
    private PDO $db;
    private Delivery $deliveryModel;
    private Order $orderModel;
    private OrderService $orderService;
    private DeliveryScheduleService $deliveryScheduleService;
    private TransactionService $transactionService;

    public function __construct()
    {
        $this->db = Database::getConnection();
        $this->deliveryModel = new Delivery();
        $this->orderModel = new Order();
        $this->orderService = new OrderService();
        $this->deliveryScheduleService = new DeliveryScheduleService();
        $this->transactionService = new TransactionService();
    }

    public function assignOrderToStaff(int $orderId, int $staffId, ?string $notes = null): void
    {
        $this->db->beginTransaction();

        try {
            $order = $this->orderModel->findByIdForUpdate($orderId);
            if (!$order) {
                throw new RuntimeException('Order not found.');
            }

            if ($order['status'] !== 'Pending') {
                throw new RuntimeException('Only pending orders can be assigned.');
            }

            $deliveryId = $this->deliveryModel->assignOrUpdate($orderId, $staffId, $notes);
            if ($deliveryId <= 0) {
                throw new RuntimeException('Unable to load delivery record after assignment upsert.');
            }

            $this->orderService->assignOrder($orderId, $staffId);
            $this->db->commit();
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $e;
        }
    }

    public function startDelivery(int $staffId, int $orderId): void
    {
        $this->db->beginTransaction();

        try {
            $delivery = $this->deliveryModel->findByOrderAndStaff($orderId, $staffId);
            if (!$delivery) {
                throw new RuntimeException('Delivery assignment not found for this staff.');
            }

            if ($delivery['order_status'] !== 'Assigned') {
                throw new RuntimeException('Only assigned orders can be started.');
            }

            $started = $this->deliveryModel->start((int) $delivery['id']);
            if (!$started) {
                throw new RuntimeException('Unable to mark delivery as started.');
            }

            $this->orderService->startOrderDelivery($orderId, $staffId);
            $this->db->commit();
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $e;
        }
    }

    public function completeDelivery(int $staffId, int $orderId, ?int $returnedQty = null): void
    {
        $this->db->beginTransaction();

        try {
            $delivery = $this->deliveryModel->findByOrderAndStaff($orderId, $staffId);
            if (!$delivery) {
                throw new RuntimeException('Delivery assignment not found for completion.');
            }

            if ($delivery['order_status'] !== 'Out for Delivery') {
                throw new RuntimeException('Only Out for Delivery orders can be completed.');
            }

            $this->orderService->completeOrderDelivery($orderId, $staffId, $returnedQty);

            $updated = $this->deliveryModel->complete((int) $delivery['id']);
            if (!$updated) {
                throw new RuntimeException('Unable to update delivery completion.');
            }

            $this->transactionService->confirmPaymentOnDelivery($orderId, $staffId);

            $this->db->commit();
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $e;
        }
    }

    public function failDelivery(int $staffId, int $orderId, string $failureReason, ?string $failureNotes = null): void
    {
        $allowedReasons = [
            'CUSTOMER_NOT_AVAILABLE',
            'CUSTOMER_REFUSED',
            'NO_EMPTY_TANK_FOR_EXCHANGE',
            'WRONG_ADDRESS',
            'OTHER',
        ];

        if (!in_array($failureReason, $allowedReasons, true)) {
            throw new InvalidArgumentException('Invalid delivery failure reason.');
        }

        $normalizedNotes = $failureNotes !== null ? trim($failureNotes) : null;
        if ($failureReason === 'OTHER' && ($normalizedNotes === null || $normalizedNotes === '')) {
            throw new InvalidArgumentException('Failure notes are required when reason is OTHER.');
        }

        $this->db->beginTransaction();

        try {
            $delivery = $this->deliveryModel->findByOrderAndStaff($orderId, $staffId);
            if (!$delivery) {
                throw new RuntimeException('Delivery assignment not found for failure.');
            }

            if ($delivery['order_status'] !== 'Out for Delivery') {
                throw new RuntimeException('Only Out for Delivery orders can be marked failed.');
            }

            $updated = $this->deliveryModel->fail((int) $delivery['id'], $failureReason, $normalizedNotes);
            if (!$updated) {
                throw new RuntimeException('Unable to update delivery failure.');
            }

            $this->orderService->failOrderDelivery($orderId, $staffId);

            $this->db->commit();
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $e;
        }
    }

    public function recordCylinderReturn(int $staffId, int $orderId, int $returnedQty): array
    {
        $this->db->beginTransaction();

        try {
            $delivery = $this->deliveryModel->findByOrderAndStaff($orderId, $staffId);
            if (!$delivery) {
                throw new RuntimeException('Delivery assignment not found for this staff.');
            }

            $result = $this->orderService->recordCylinderReturn($orderId, $returnedQty, $staffId);

            $this->db->commit();

            return $result;
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $e;
        }
    }

    public function normalizeStaffDeliveryStatusFilter(?string $status): ?array
    {
        if ($status === null) {
            return null;
        }

        $normalized = trim($status);
        if ($normalized === '') {
            return null;
        }

        $aliases = [
            'active' => ['Assigned', 'Out for Delivery'],
            'out for delivery' => ['Out for Delivery'],
            'delivered' => ['Delivered'],
            'failed' => ['Failed'],
            'cancelled' => ['Cancelled'],
            'canceled' => ['Cancelled'],
            'assigned' => ['Assigned'],
        ];

        $lookup = strtolower($normalized);
        if (array_key_exists($lookup, $aliases)) {
            return $aliases[$lookup];
        }

        if (in_array($normalized, ['Assigned', 'Out for Delivery', 'Delivered', 'Failed', 'Cancelled'], true)) {
            return [$normalized];
        }

        throw new RuntimeException('Invalid delivery status filter.');
    }

    public function getStaffDeliveryQueue(int $staffId, ?array $statuses = null, ?int $limit = null, int $offset = 0): array
    {
        $rows = $this->deliveryModel->getByStaff($staffId, $statuses, $limit, $offset);
        $deliveries = [];

        foreach ($rows as $row) {
            $deliveryId = (int) $row['id'];

            if (!array_key_exists($deliveryId, $deliveries)) {
                $schedule = $this->deliveryScheduleService->getSlotState(
                    $row['delivery_date'] ?? null,
                    $row['time_slot'] ?? null
                );
                $fullAddressParts = array_filter([
                    trim((string) ($row['delivery_address_line'] ?? '')),
                    trim((string) ($row['delivery_barangay'] ?? '')),
                    trim((string) ($row['delivery_city'] ?? '')),
                ], static fn(string $value): bool => $value !== '');

                $deliveries[$deliveryId] = [
                    'id' => $deliveryId,
                    'order_id' => (int) $row['order_id'],
                    'order_number' => $row['order_number'] ?? null,
                    'staff_id' => (int) $row['staff_id'],
                    'empty_received' => (int) $row['empty_received'],
                    'assigned_at' => $row['assigned_at'],
                    'started_at' => $row['started_at'],
                    'delivered_at' => $row['delivered_at'],
                    'failed_at' => $row['failed_at'],
                    'failure_reason' => $row['failure_reason'],
                    'failure_notes' => $row['failure_notes'],
                    'notes' => $row['notes'],
                    'order_status' => $row['order_status'],
                    'delivery_date' => $schedule['delivery_date'],
                    'time_slot' => $schedule['time_slot'],
                    'slot_label' => $schedule['slot_label'],
                    'slot_start' => $schedule['slot_start'],
                    'slot_end' => $schedule['slot_end'],
                    'slot_state' => $schedule['slot_state'],
                    'is_overdue' => $schedule['is_overdue'],
                    'is_current' => $schedule['is_current'],
                    'total_amount' => $row['total_amount'],
                    'purchase_type' => (string) $row['purchase_type'],
                    'expected_return' => (int) $row['expected_return'],
                    'cylinder_qty' => 0,
                    'requires_return' => (int) $row['expected_return'] > 0 ? 1 : 0,
                    'returned_qty' => (int) $row['returned_qty'],
                    'return_status' => (string) $row['return_status'],
                    'returned_at' => $row['returned_at'],
                    'returned_by' => $row['returned_by'] !== null ? (int) $row['returned_by'] : null,
                    'order_created_at' => $row['order_created_at'],
                    'customer_name' => $row['delivery_name'],
                    'contact_number' => $row['delivery_phone'],
                    'full_address' => implode(', ', $fullAddressParts),
                    'payment_status' => $row['payment_status'],
                    'cancellation_reason' => $row['cancellation_reason'],
                    'items' => [],
                ];
            }

            if ($row['order_item_id'] !== null) {
                $deliveries[$deliveryId]['items'][] = [
                    'id' => (int) $row['order_item_id'],
                    'product_id' => (int) $row['product_id'],
                    'product_name' => (string) $row['product_name'],
                    'quantity' => (int) $row['quantity'],
                    'purchase_type' => (string) ($row['item_purchase_type'] ?? $row['purchase_type'] ?? ''),
                    'return_empty' => (int) $row['return_empty'],
                    'unit_price' => $row['unit_price'],
                    'subtotal' => $row['subtotal'],
                ];
            }
        }

        return array_values($deliveries);
    }
}
