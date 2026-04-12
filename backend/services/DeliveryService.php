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

    public function getStaffDeliveryQueue(int $staffId, ?int $limit = null, int $offset = 0): array
    {
        return $this->deliveryModel->getByStaff($staffId, $limit, $offset);
    }
}
