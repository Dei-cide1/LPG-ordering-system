<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../models/Address.php';
require_once __DIR__ . '/../models/CartItem.php';
require_once __DIR__ . '/../models/Order.php';
require_once __DIR__ . '/../models/OrderItem.php';
require_once __DIR__ . '/../models/ServiceArea.php';
require_once __DIR__ . '/LogService.php';
require_once __DIR__ . '/ProductService.php';
require_once __DIR__ . '/RewardService.php';
require_once __DIR__ . '/TransactionService.php';

class OrderService
{
    private const CUSTOMER_ORDER_ACTION_COOLDOWN_SECONDS = 3;
    private const ACTION_CANCEL_REQUEST = 'ORDER_CANCEL_REQUEST';
    private const ACTION_REORDER_REQUEST = 'ORDER_REORDER_REQUEST';

    private PDO $db;
    private Address $addressModel;
    private CartItem $cartItemModel;
    private Order $orderModel;
    private OrderItem $orderItemModel;
    private ServiceArea $serviceAreaModel;
    private LogService $logService;
    private ProductService $productService;
    private RewardService $rewardService;
    private TransactionService $transactionService;

    public function __construct()
    {
        $this->db = Database::getConnection();
        $this->addressModel = new Address();
        $this->cartItemModel = new CartItem();
        $this->orderModel = new Order();
        $this->orderItemModel = new OrderItem();
        $this->serviceAreaModel = new ServiceArea();
        $this->logService = new LogService();
        $this->productService = new ProductService();
        $this->rewardService = new RewardService();
        $this->transactionService = new TransactionService();
    }

    public function createOrderFromCart(int $customerId, int $addressId, string $timeSlot, array $selectedProductIds = []): array
    {
        $this->validateCreateOrderInput($customerId, $addressId, $timeSlot);

        $normalizedProductIds = $this->normalizeSelectedProductIds($selectedProductIds);
        $cartItems = $normalizedProductIds === []
            ? $this->cartItemModel->getByCustomerId($customerId)
            : $this->cartItemModel->getByCustomerAndProductIds($customerId, $normalizedProductIds);

        if ($cartItems === []) {
            throw new RuntimeException('Cart is empty.');
        }

        $rawItems = [];
        foreach ($cartItems as $cartItem) {
            $rawItems[] = [
                'product_id' => (int) $cartItem['product_id'],
                'quantity' => (int) $cartItem['quantity'],
                'return_empty' => !empty($cartItem['return_empty']),
            ];
        }

        return $this->createOrder($customerId, $addressId, $timeSlot, $rawItems, true, $normalizedProductIds);
    }

    public function createBuyNowOrder(
        int $customerId,
        int $addressId,
        string $timeSlot,
        int $productId,
        int $quantity,
        bool $returnEmpty,
        string $paymentMethod = 'Cash on Delivery'
    ): array {
        $normalizedPaymentMethod = trim($paymentMethod);
        if ($normalizedPaymentMethod === '' || !in_array($normalizedPaymentMethod, ['Cash on Delivery', 'COD'], true)) {
            throw new RuntimeException('Invalid payment method.');
        }

        return $this->createOrder(
            $customerId,
            $addressId,
            $timeSlot,
            [[
                'product_id' => $productId,
                'quantity' => $quantity,
                'return_empty' => $returnEmpty,
            ]],
            false
        );
    }

    public function createFromReorder(
        int $originalOrderId,
        int $customerId,
        string $timeSlot,
        ?int $addressId = null
    ): array {
        if ($originalOrderId <= 0 || $customerId <= 0) {
            throw new RuntimeException('Invalid order or customer id.');
        }

        $ownsTransaction = !$this->db->inTransaction();
        if ($ownsTransaction) {
            $this->db->beginTransaction();
        }

        try {
            $originalOrder = $this->orderModel->findByIdForUpdate($originalOrderId);
            if (!$originalOrder || (int) $originalOrder['customer_id'] !== $customerId) {
                throw new RuntimeException('Order does not belong to customer.');
            }

            $this->enforceCustomerOrderActionCooldown(
                $customerId,
                self::ACTION_REORDER_REQUEST,
                $originalOrderId,
                'Please wait a moment before reordering this order again.'
            );

            $targetAddressId = $addressId ?? (int) $originalOrder['address_id'];
            $originalItems = $this->orderItemModel->getByOrder($originalOrderId);
            $rawItems = [];

            foreach ($originalItems as $item) {
                $unitPrice = (float) ($item['unit_price'] ?? 0);
                $subtotal = (float) ($item['subtotal'] ?? 0);

                if ($unitPrice <= 0 && $subtotal <= 0) {
                    continue;
                }

                $rawItems[] = [
                    'product_id' => (int) $item['product_id'],
                    'quantity' => (int) $item['quantity'],
                    'return_empty' => !empty($item['return_empty']),
                ];
            }

            if ($rawItems === []) {
                throw new RuntimeException('Original order has no reorderable items.');
            }

            $result = $this->createOrder($customerId, $targetAddressId, $timeSlot, $rawItems, false);
            $this->logService->logCustomerOrderAction(
                $customerId,
                self::ACTION_REORDER_REQUEST,
                $originalOrderId,
                'Customer submitted reorder request.'
            );

            if ($ownsTransaction) {
                $this->db->commit();
            }

            return $result;
        } catch (Throwable $e) {
            if ($ownsTransaction && $this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $e;
        }
    }

    public function createOrder(
        int $customerId,
        int $addressId,
        string $timeSlot,
        array $items,
        bool $clearCart = false,
        array $clearProductIds = []
    ): array {
        $this->validateCreateOrderInput($customerId, $addressId, $timeSlot);

        if ($items === []) {
            throw new RuntimeException('Order items cannot be empty.');
        }

        $deliverySnapshot = $this->validateAddressAndServiceArea($customerId, $addressId);

        $preparedItems = $this->productService->prepareOrderItems($items);
        $totalAmount = 0.0;
        foreach ($preparedItems as $preparedItem) {
            $totalAmount += (float) $preparedItem['subtotal'];
        }

        $ownsTransaction = !$this->db->inTransaction();
        if ($ownsTransaction) {
            $this->db->beginTransaction();
        }

        try {
            $orderId = $this->orderModel->create([
                'customer_id' => $customerId,
                'address_id' => $addressId,
                'delivery_name' => $deliverySnapshot['delivery_name'],
                'delivery_phone' => $deliverySnapshot['delivery_phone'],
                'delivery_address_line' => $deliverySnapshot['delivery_address_line'],
                'delivery_barangay' => $deliverySnapshot['delivery_barangay'],
                'delivery_city' => $deliverySnapshot['delivery_city'],
                'status' => 'Pending',
                'time_slot' => $timeSlot,
                'payment_method' => 'Cash on Delivery',
                'total_amount' => $totalAmount,
            ]);

            $this->orderItemModel->insertItems($orderId, $preparedItems);

            $this->transactionService->createCodTransactionRecord($orderId, (float) round($totalAmount, 2));

            if ($clearCart) {
                if ($clearProductIds === []) {
                    $this->cartItemModel->clearByCustomerId($customerId);
                } else {
                    $this->cartItemModel->clearByCustomerIdAndProductIds($customerId, $clearProductIds);
                }
            }

            if ($ownsTransaction) {
                $this->db->commit();
            }

            return [
                'order_id' => $orderId,
                'total_amount' => round($totalAmount, 2),
            ];
        } catch (Throwable $e) {
            if ($ownsTransaction && $this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $e;
        }
    }

    public function getCustomerOrders(int $customerId, ?int $limit = null, int $offset = 0): array
    {
        return $this->orderModel->getByCustomerId($customerId, $limit, $offset);
    }

    public function getOrderDetails(int $orderId): array
    {
        $order = $this->orderModel->findById($orderId);
        if (!$order) {
            throw new RuntimeException('Order not found.');
        }

        $order['items'] = $this->orderItemModel->getByOrder($orderId);
        return $order;
    }

    public function getCustomerOrderDetails(int $customerId, int $orderId): array
    {
        if ($customerId <= 0 || $orderId <= 0) {
            throw new RuntimeException('Invalid customer or order id.');
        }

        $order = $this->getOrderDetails($orderId);
        if ((int) $order['customer_id'] !== $customerId) {
            throw new RuntimeException('Order does not belong to customer.');
        }

        return $order;
    }

    public function assignOrder(int $orderId, ?int $actorUserId = null): void
    {
        $this->changeStatus($orderId, 'Pending', 'Assigned', $actorUserId);
    }

    public function startOrderDelivery(int $orderId, ?int $actorUserId = null): void
    {
        $this->changeStatus($orderId, 'Assigned', 'Out for Delivery', $actorUserId);
    }

    public function completeOrderDelivery(int $orderId, ?int $actorUserId = null): void
    {
        $this->changeStatus($orderId, 'Out for Delivery', 'Delivered', $actorUserId);
    }

    public function cancelOrder(int $orderId, ?int $actorUserId = null): void
    {
        $ownsTransaction = !$this->db->inTransaction();
        if ($ownsTransaction) {
            $this->db->beginTransaction();
        }

        try {
            $order = $this->orderModel->findByIdForUpdate($orderId);
            if (!$order) {
                throw new RuntimeException('Order not found.');
            }

            $currentStatus = (string) $order['status'];
            if (!in_array($currentStatus, ['Pending', 'Assigned'], true)) {
                throw new RuntimeException('Only pending or assigned orders can be cancelled.');
            }

            if ($actorUserId !== null && $actorUserId > 0) {
                $this->enforceCustomerOrderActionCooldown(
                    $actorUserId,
                    self::ACTION_CANCEL_REQUEST,
                    $orderId,
                    'Please wait a moment before cancelling this order again.'
                );
            }

            $this->changeStatusWithLockedOrder($order, $currentStatus, 'Cancelled', $actorUserId);

            if ($actorUserId !== null && $actorUserId > 0) {
                $this->logService->logCustomerOrderAction(
                    $actorUserId,
                    self::ACTION_CANCEL_REQUEST,
                    $orderId,
                    'Customer submitted cancel request.'
                );
            }

            if ($ownsTransaction) {
                $this->db->commit();
            }
        } catch (Throwable $e) {
            if ($ownsTransaction && $this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $e;
        }
    }

    private function changeStatus(int $orderId, string $expectedCurrentStatus, string $nextStatus, ?int $actorUserId = null): void
    {
        $ownsTransaction = !$this->db->inTransaction();
        if ($ownsTransaction) {
            $this->db->beginTransaction();
        }

        try {
            $order = $this->orderModel->findByIdForUpdate($orderId);
            if (!$order) {
                throw new RuntimeException('Order not found.');
            }

            $this->changeStatusWithLockedOrder($order, $expectedCurrentStatus, $nextStatus, $actorUserId);

            if ($ownsTransaction) {
                $this->db->commit();
            }
        } catch (Throwable $e) {
            if ($ownsTransaction && $this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $e;
        }
    }

    private function changeStatusWithLockedOrder(array $order, string $expectedCurrentStatus, string $nextStatus, ?int $actorUserId = null): void
    {
        $orderId = (int) $order['id'];
        $currentStatus = (string) $order['status'];
        if ($currentStatus !== $expectedCurrentStatus) {
            throw new RuntimeException('Invalid order status transition: ' . $currentStatus . ' -> ' . $nextStatus);
        }

        if (!$this->isValidTransition($currentStatus, $nextStatus)) {
            throw new RuntimeException('Invalid order status transition: ' . $currentStatus . ' -> ' . $nextStatus);
        }

        $customerId = (int) $order['customer_id'];
        $completedBeforeCurrentOrder = 0;
        $shouldApplyReward = false;

        if ($nextStatus === 'Delivered') {
            $completedBeforeCurrentOrder = $this->rewardService->countCompletedOrders($customerId);
            $shouldApplyReward = $this->rewardService->isRewardMilestoneReached($completedBeforeCurrentOrder);
        }

        if ($nextStatus === 'Out for Delivery') {
            $items = $this->orderItemModel->getByOrder($orderId);
            if ($items === []) {
                throw new RuntimeException('Cannot dispatch order without items.');
            }

            $this->productService->reduceStockForItems($items);
        }

        $updated = $this->orderModel->updateStatus($orderId, $nextStatus);
        if (!$updated) {
            throw new RuntimeException('Order status update failed.');
        }

        if ($nextStatus === 'Delivered' && $shouldApplyReward && !$this->rewardService->hasRewardForOrder($orderId)) {
            $this->addFreeSoap($orderId);
            $this->rewardService->logReward([
                'customer_id' => $customerId,
                'order_id' => $orderId,
                'trigger_order' => $completedBeforeCurrentOrder,
                'reward_order' => $completedBeforeCurrentOrder + 1,
            ]);
        }

        $logActorId = $actorUserId ?: $customerId;
        $this->logService->logOrderStatusChange(
            $logActorId,
            $orderId,
            $currentStatus,
            $nextStatus
        );
    }

    private function validateCreateOrderInput(int $customerId, int $addressId, string $timeSlot): void
    {
        if ($customerId <= 0 || $addressId <= 0) {
            throw new RuntimeException('Invalid customer or address.');
        }

        if (!in_array($timeSlot, ['Morning', 'Afternoon', 'Evening'], true)) {
            throw new RuntimeException('Invalid time slot.');
        }
    }

    private function validateAddressAndServiceArea(int $customerId, int $addressId): array
    {
        $selectedAddress = $this->addressModel->findCheckoutSnapshotById($addressId);
        if ($selectedAddress === null || (int) $selectedAddress['customer_id'] !== $customerId) {
            throw new RuntimeException('Address does not belong to customer.');
        }

        $barangayId = (int) $selectedAddress['barangay_id'];
        if (!$this->serviceAreaModel->validateBarangay($barangayId)) {
            throw new RuntimeException('Selected address is outside active service areas.');
        }

        $snapshot = [
            'delivery_name' => (string) ($selectedAddress['recipient_name'] ?? ''),
            'delivery_phone' => (string) ($selectedAddress['contact_number'] ?? ''),
            'delivery_address_line' => (string) ($selectedAddress['house_street'] ?? ''),
            'delivery_barangay' => (string) ($selectedAddress['barangay_name'] ?? ''),
            'delivery_city' => (string) ($selectedAddress['city'] ?? ''),
        ];

        $this->assertDeliverySnapshotComplete($snapshot);

        return $snapshot;
    }

    /**
     * Checkout is the only point where mutable saved-address data may be read.
     * Once the order is created, orders.delivery_* becomes the immutable source
     * of truth for delivery, rider operations, dashboards, and reports.
     */
    private function assertDeliverySnapshotComplete(array $snapshot): void
    {
        foreach (['delivery_name', 'delivery_address_line', 'delivery_barangay', 'delivery_city'] as $field) {
            if (trim((string) ($snapshot[$field] ?? '')) === '') {
                throw new RuntimeException('Selected address is incomplete for checkout.');
            }
        }
    }

    private function normalizeSelectedProductIds(array $selectedProductIds): array
    {
        return array_values(array_filter(
            array_unique(array_map('intval', $selectedProductIds)),
            static function (int $productId): bool {
                return $productId > 0;
            }
        ));
    }

    private function isValidTransition(string $currentStatus, string $nextStatus): bool
    {
        if ($currentStatus === $nextStatus) {
            return false;
        }

        $allowedTransitions = [
            'Pending' => ['Assigned', 'Cancelled'],
            'Assigned' => ['Out for Delivery', 'Cancelled'],
            'Out for Delivery' => ['Delivered'],
            'Delivered' => [],
            'Cancelled' => [],
        ];

        if (!array_key_exists($currentStatus, $allowedTransitions)) {
            return false;
        }

        return in_array($nextStatus, $allowedTransitions[$currentStatus], true);
    }

    private function enforceCustomerOrderActionCooldown(int $customerId, string $action, int $orderId, string $message): void
    {
        if ($this->logService->hasRecentCustomerOrderAction(
            $customerId,
            $action,
            $orderId,
            self::CUSTOMER_ORDER_ACTION_COOLDOWN_SECONDS
        )) {
            throw new RuntimeException($message);
        }
    }

    private function addFreeSoap(int $orderId): void
    {
        $soapProduct = $this->productService->getProductByName('Free Soap');

        if ($soapProduct === null) {
            $soapProductId = $this->productService->createProduct([
                'name' => 'Free Soap',
                'description' => 'Automatic reward item for every 5 completed orders.',
                'size' => '1pc',
                'price_with_return' => 0,
                'price_without_return' => 0,
                'stock_quantity' => 999999,
                'status' => 'available',
            ]);
        } else {
            $soapProductId = (int) $soapProduct['id'];
        }

        $this->orderItemModel->insertItems($orderId, [[
            'product_id' => $soapProductId,
            'quantity' => 1,
            'return_empty' => false,
            'unit_price' => 0,
            'subtotal' => 0,
        ]]);
    }
}
