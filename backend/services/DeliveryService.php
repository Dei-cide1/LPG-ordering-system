<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../models/Delivery.php';
require_once __DIR__ . '/../models/Order.php';
require_once __DIR__ . '/EmptyTankService.php';
require_once __DIR__ . '/OrderService.php';
require_once __DIR__ . '/TransactionService.php';

class DeliveryService
{
    private PDO $db;
    private Delivery $deliveryModel;
    private Order $orderModel;
    private EmptyTankService $emptyTankService;
    private OrderService $orderService;
    private TransactionService $transactionService;

    public function __construct()
    {
        $this->db = Database::getConnection();
        $this->deliveryModel = new Delivery();
        $this->orderModel = new Order();
        $this->emptyTankService = new EmptyTankService();
        $this->orderService = new OrderService();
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

            if ($this->deliveryModel->existsByOrder($orderId)) {
                throw new RuntimeException('Order is already assigned.');
            }

            // Rule: do not allow new assignments when staff already has an active delivery.
            if ($this->deliveryModel->hasActiveOutForDelivery($staffId)) {
                throw new RuntimeException('Cannot assign: staff already has an active Out for Delivery order.');
            }

            $this->deliveryModel->assign($orderId, $staffId, $notes);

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

            if ($this->deliveryModel->hasActiveOutForDelivery($staffId)) {
                throw new RuntimeException('Staff already has an active Out for Delivery order.');
            }

            $nextAssigned = $this->deliveryModel->getNextAssignedForStaff($staffId);
            if (!$nextAssigned || (int) $nextAssigned['order_id'] !== $orderId) {
                throw new RuntimeException('Queue violation: dispatch the earliest assigned order first.');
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

    public function completeDelivery(int $staffId, int $orderId, bool $emptyReceived): void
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

            $updated = $this->deliveryModel->complete((int) $delivery['id'], $emptyReceived);
            if (!$updated) {
                throw new RuntimeException('Unable to update delivery completion.');
            }

            $this->transactionService->confirmPaymentOnDelivery($orderId, $staffId);
            $this->orderService->completeOrderDelivery($orderId, $staffId);

            // Empty tank inventory increases only when delivery is delivered and empties were confirmed received.
            $this->emptyTankService->recordReturnedEmptiesForDeliveredOrder($orderId, $emptyReceived);

            $this->db->commit();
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
            'cancelled' => ['Cancelled'],
            'canceled' => ['Cancelled'],
            'assigned' => ['Assigned'],
        ];

        $lookup = strtolower($normalized);
        if (array_key_exists($lookup, $aliases)) {
            return $aliases[$lookup];
        }

        if (in_array($normalized, ['Assigned', 'Out for Delivery', 'Delivered', 'Cancelled'], true)) {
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
                $fullAddressParts = array_filter([
                    trim((string) ($row['address_label'] ?? '')),
                    trim((string) ($row['house_street'] ?? '')),
                    trim((string) ($row['city'] ?? '')),
                ], static fn(string $value): bool => $value !== '');

                $deliveries[$deliveryId] = [
                    'id' => $deliveryId,
                    'order_id' => (int) $row['order_id'],
                    'staff_id' => (int) $row['staff_id'],
                    'empty_received' => (int) $row['empty_received'],
                    'assigned_at' => $row['assigned_at'],
                    'started_at' => $row['started_at'],
                    'delivered_at' => $row['delivered_at'],
                    'notes' => $row['notes'],
                    'order_status' => $row['order_status'],
                    'time_slot' => $row['time_slot'],
                    'total_amount' => $row['total_amount'],
                    'order_created_at' => $row['order_created_at'],
                    'customer_name' => $row['customer_name'],
                    'contact_number' => $row['contact_number'],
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
                    'return_empty' => (int) $row['return_empty'],
                    'unit_price' => $row['unit_price'],
                    'subtotal' => $row['subtotal'],
                ];
            }
        }

        return array_values($deliveries);
    }
}
