<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../models/Delivery.php';
require_once __DIR__ . '/EmptyTankService.php';
require_once __DIR__ . '/OrderService.php';
require_once __DIR__ . '/TransactionService.php';

class DeliveryService
{
    private PDO $db;
    private Delivery $deliveryModel;
    private EmptyTankService $emptyTankService;
    private OrderService $orderService;
    private TransactionService $transactionService;

    public function __construct()
    {
        $this->db = Database::getConnection();
        $this->deliveryModel = new Delivery();
        $this->emptyTankService = new EmptyTankService();
        $this->orderService = new OrderService();
        $this->transactionService = new TransactionService();
    }

    public function assignOrderToStaff(int $orderId, int $staffId, ?string $notes = null): void
    {
        $this->db->beginTransaction();

        try {
            $order = $this->orderService->getOrderDetails($orderId);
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

            $this->orderService->updateOrderStatus($orderId, 'Assigned', $staffId);
            $this->db->commit();
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $e;
        }
    }

    public function markOutForDelivery(int $orderId, int $staffId): void
    {
        $delivery = $this->deliveryModel->findByOrderAndStaff($orderId, $staffId);
        if (!$delivery) {
            throw new RuntimeException('Delivery assignment not found for this staff.');
        }

        if ($this->deliveryModel->hasActiveOutForDelivery($staffId) && $delivery['order_status'] !== 'Out for Delivery') {
            throw new RuntimeException('Staff already has an active Out for Delivery order.');
        }

        // Queue rule: only the earliest Assigned order can be moved to Out for Delivery.
        $nextAssigned = $this->deliveryModel->getNextAssignedForStaff($staffId);
        if (!$nextAssigned || (int) $nextAssigned['order_id'] !== $orderId) {
            throw new RuntimeException('Queue violation: dispatch the earliest assigned order first.');
        }

        $this->orderService->updateOrderStatus($orderId, 'Out for Delivery', $staffId);
    }

    public function completeDelivery(int $orderId, int $staffId, bool $emptyReceived): void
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
            $this->orderService->updateOrderStatus($orderId, 'Delivered', $staffId);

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

    public function getStaffDeliveryQueue(int $staffId): array
    {
        return $this->deliveryModel->getByStaff($staffId);
    }

    public function updateDeliveryStatus(int $orderId, int $staffId, string $status, ?bool $emptyReceived = null): void
    {
        if ($status === 'Out for Delivery') {
            $this->markOutForDelivery($orderId, $staffId);
            return;
        }

        if ($status === 'Delivered') {
            $this->completeDelivery($orderId, $staffId, $emptyReceived ?? false);
            return;
        }

        throw new RuntimeException('Unsupported delivery status update.');
    }
}
