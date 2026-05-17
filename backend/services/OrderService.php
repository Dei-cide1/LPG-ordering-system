<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../models/Address.php';
require_once __DIR__ . '/../models/CartItem.php';
require_once __DIR__ . '/../models/Order.php';
require_once __DIR__ . '/../models/OrderItem.php';
require_once __DIR__ . '/../models/ServiceArea.php';
require_once __DIR__ . '/LogService.php';
require_once __DIR__ . '/DeliveryScheduleService.php';
require_once __DIR__ . '/ProductService.php';
require_once __DIR__ . '/RewardService.php';
require_once __DIR__ . '/SettingsService.php';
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
    private DeliveryScheduleService $deliveryScheduleService;
    private ProductService $productService;
    private RewardService $rewardService;
    private SettingsService $settingsService;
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
        $this->deliveryScheduleService = new DeliveryScheduleService();
        $this->productService = new ProductService();
        $this->rewardService = new RewardService();
        $this->settingsService = new SettingsService();
        $this->transactionService = new TransactionService();
    }

    public function createOrderFromCart(
        int $customerId,
        int $addressId,
        string $deliveryDate,
        string $timeSlot,
        array $selectedCartItemIds = [],
        bool $redeemRewards = false
    ): array
    {
        $this->validateCreateOrderInput($customerId, $addressId);

        $normalizedCartItemIds = $this->normalizeSelectedCartItemIds($selectedCartItemIds);
        if ($normalizedCartItemIds === []) {
            throw new RuntimeException('Select at least one cart item for checkout.');
        }

        $cartItems = $this->cartItemModel->getByCustomerAndItemIds($customerId, $normalizedCartItemIds);

        if ($cartItems === []) {
            throw new RuntimeException('Cart is empty.');
        }

        $rawItems = [];
        foreach ($cartItems as $cartItem) {
            $rawItems[] = [
                'product_id' => (int) $cartItem['product_id'],
                'quantity' => (int) $cartItem['quantity'],
                'purchase_type' => $cartItem['purchase_type'] ?? 'PURCHASE',
                'return_empty' => false,
            ];
        }

        $this->productService->assertSellableProductIds(array_column($rawItems, 'product_id'));

        return $this->createOrder(
            $customerId,
            $addressId,
            $deliveryDate,
            $timeSlot,
            $rawItems,
            true,
            $normalizedCartItemIds,
            $redeemRewards
        );
    }

    public function createBuyNowOrder(
        int $customerId,
        int $addressId,
        string $deliveryDate,
        string $timeSlot,
        int $productId,
        int $quantity,
        string $purchaseType,
        string $paymentMethod = 'Cash on Delivery',
        bool $redeemRewards = false
    ): array {
        $normalizedPaymentMethod = trim($paymentMethod);
        if ($normalizedPaymentMethod === '' || !in_array($normalizedPaymentMethod, ['Cash on Delivery', 'COD'], true)) {
            throw new RuntimeException('Invalid payment method.');
        }

        return $this->createOrder(
            $customerId,
            $addressId,
            $deliveryDate,
            $timeSlot,
            [[
                'product_id' => $productId,
                'quantity' => $quantity,
                'purchase_type' => $purchaseType,
                'return_empty' => false,
            ]],
            false,
            [],
            $redeemRewards
        );
    }

    public function createFromReorder(
        int $originalOrderId,
        int $customerId,
        string $deliveryDate,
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
                    'purchase_type' => $item['purchase_type'] ?? 'PURCHASE',
                    'return_empty' => false,
                ];
            }

            if ($rawItems === []) {
                throw new RuntimeException('Original order has no reorderable items.');
            }

            $result = $this->createOrder($customerId, $targetAddressId, $deliveryDate, $timeSlot, $rawItems, false);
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
        string $deliveryDate,
        string $timeSlot,
        array $items,
        bool $clearCart = false,
        array $clearCartItemIds = [],
        bool $redeemRewards = false
    ): array {
        $this->validateCreateOrderInput($customerId, $addressId);

        if ($items === []) {
            throw new RuntimeException('Order items cannot be empty.');
        }

        $schedule = $this->deliveryScheduleService->normalizeCheckoutSchedule($deliveryDate, $timeSlot);
        $this->settingsService->assertCheckoutAllowedForSchedule($schedule['delivery_date']);
        $deliverySnapshot = $this->validateAddressAndServiceArea($customerId, $addressId);

        $preparedPaidItems = $this->productService->prepareOrderItems($items);
        $subtotalAmount = 0.0;
        foreach ($preparedPaidItems as $preparedItem) {
            $subtotalAmount += (float) $preparedItem['subtotal'];
        }
        $deliveryFee = $this->settingsService->getDeliveryFee();
        $totalAmount = $subtotalAmount + $deliveryFee;
        $expectedReturn = $this->calculatePreparedExchangeQuantity($preparedPaidItems);
        $legacyPurchaseType = $this->resolveLegacyOrderPurchaseType($preparedPaidItems);

        $ownsTransaction = !$this->db->inTransaction();
        if ($ownsTransaction) {
            $this->db->beginTransaction();
        }

        try {
            $preparedRewardItems = $this->rewardService->prepareCheckoutRewardItems(
                $customerId,
                $redeemRewards,
                true
            );
            $preparedItems = array_merge($preparedPaidItems, $preparedRewardItems);

            $this->productService->reserveStockForItems($preparedItems);

            $orderId = $this->orderModel->create([
                'customer_id' => $customerId,
                'address_id' => $addressId,
                'delivery_name' => $deliverySnapshot['delivery_name'],
                'delivery_phone' => $deliverySnapshot['delivery_phone'],
                'delivery_address_line' => $deliverySnapshot['delivery_address_line'],
                'delivery_barangay' => $deliverySnapshot['delivery_barangay'],
                'delivery_city' => $deliverySnapshot['delivery_city'],
                'status' => 'Pending',
                'delivery_date' => $schedule['delivery_date'],
                'time_slot' => $schedule['time_slot'],
                'payment_method' => 'Cash on Delivery',
                'total_amount' => $totalAmount,
                'purchase_type' => $legacyPurchaseType,
                'cylinder_qty' => 0,
                'requires_return' => 0,
                'returned_qty' => 0,
                'return_status' => $expectedReturn > 0 ? 'PENDING' : 'COMPLETE',
            ]);

            $this->orderItemModel->insertItems($orderId, $preparedItems);

            $this->transactionService->createCodTransactionRecord($orderId, (float) round($totalAmount, 2));

            if ($clearCart) {
                if ($clearCartItemIds === []) {
                    $this->cartItemModel->clearByCustomerId($customerId);
                } else {
                    $this->cartItemModel->clearByCustomerIdAndItemIds($customerId, $clearCartItemIds);
                }
            }

            if ($preparedRewardItems !== []) {
                $this->rewardService->consumeCheckoutRewardItems($customerId, $preparedRewardItems);
            }

            if ($ownsTransaction) {
                $this->db->commit();
            }

            $createdOrder = $this->orderModel->findById($orderId);

            return [
                'order_id' => $orderId,
                'order_number' => $createdOrder['order_number'] ?? null,
                'subtotal_amount' => round($subtotalAmount, 2),
                'delivery_fee' => round($deliveryFee, 2),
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
        return array_map(
            fn(array $order): array => $this->attachReturnExpectation($order),
            $this->orderModel->getByCustomerId($customerId, $limit, $offset)
        );
    }

    public function getOrderDetails(int $orderId): array
    {
        $order = $this->orderModel->findById($orderId);
        if (!$order) {
            throw new RuntimeException('Order not found.');
        }

        $order['items'] = $this->orderItemModel->getByOrder($orderId);
        return $this->attachReturnExpectation($order);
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

    /**
     * Returns the order details and its associated transaction record,
     * for use by the receipt view. Keeps the route free of direct model access.
     *
     * @return array{order: array, transaction: array|null, items: array}
     */
    public function getOrderReceipt(int $orderId): array
    {
        $order = $this->getOrderDetails($orderId);

        return [
            'order'       => $order,
            'transaction' => $this->transactionService->getByOrder($orderId),
            'items'       => $order['items'] ?? [],
        ];
    }

    public function assignOrder(int $orderId, ?int $actorUserId = null): void
    {
        $this->changeStatus($orderId, 'Pending', 'Assigned', $actorUserId);
    }

    public function startOrderDelivery(int $orderId, ?int $actorUserId = null): void
    {
        $this->changeStatus($orderId, 'Assigned', 'Out for Delivery', $actorUserId);
    }

    public function completeOrderDelivery(int $orderId, ?int $actorUserId = null, ?int $returnedQty = null): void
    {
        $ownsTransaction = !$this->db->inTransaction();
        if ($ownsTransaction) {
            $this->db->beginTransaction();
        }

        try {
            $expectedReturn = $this->calculateExpectedReturn($orderId);
            if ($expectedReturn > 0) {
                if ($returnedQty === null) {
                    throw new RuntimeException('Returned quantity is required for exchange deliveries.');
                }

                $this->recordCylinderReturn($orderId, $returnedQty, (int) ($actorUserId ?? 0));
            }

            $this->changeStatus($orderId, 'Out for Delivery', 'Delivered', $actorUserId);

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

    public function failOrderDelivery(int $orderId, ?int $actorUserId = null): void
    {
        $this->changeStatus($orderId, 'Out for Delivery', 'Failed', $actorUserId);
    }

    public function recordCylinderReturn(int $orderId, int $returnedQty, int $returnedBy): array
    {
        if ($orderId <= 0) {
            throw new RuntimeException('Invalid order id.');
        }

        if ($returnedBy <= 0) {
            throw new RuntimeException('Invalid return submitter.');
        }

        if ($returnedQty < 0) {
            throw new InvalidArgumentException('Returned quantity cannot be negative.');
        }

        $ownsTransaction = !$this->db->inTransaction();
        if ($ownsTransaction) {
            $this->db->beginTransaction();
        }

        try {
            $order = $this->orderModel->findByIdForUpdate($orderId);
            if (!$order) {
                throw new RuntimeException('Order not found.');
            }

            $expected = $this->calculateExpectedReturn($orderId);
            if ($expected <= 0) {
                throw new DomainException('This order does not require cylinder return.');
            }

            if ((string) ($order['return_status'] ?? '') !== 'PENDING') {
                throw new DomainException('Cylinder return has already been submitted for this order.');
            }

            if ($returnedQty > $expected) {
                throw new InvalidArgumentException('Returned quantity cannot exceed expected return quantity.');
            }

            $returnStatus = $returnedQty === $expected ? 'COMPLETE' : 'MISSING';
            $updated = $this->orderModel->updateCylinderReturn($orderId, $returnedQty, $returnStatus, $returnedBy);
            if (!$updated) {
                throw new DomainException('Cylinder return has already been submitted for this order.');
            }

            if ($ownsTransaction) {
                $this->db->commit();
            }

            return [
                'order_id' => $orderId,
                'expected_return' => $expected,
                'returned_qty' => $returnedQty,
                'return_status' => $returnStatus,
                'returned_by' => $returnedBy,
            ];
        } catch (Throwable $e) {
            if ($ownsTransaction && $this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $e;
        }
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
        $completedAfterCurrentOrder = 0;
        $shouldApplyReward = false;

        if ($nextStatus === 'Delivered') {
            $completedBeforeCurrentOrder = $this->rewardService->countCompletedOrders($customerId);
            $completedAfterCurrentOrder = $completedBeforeCurrentOrder + 1;
            $shouldApplyReward = $this->rewardService->isRewardMilestoneReached($completedAfterCurrentOrder);
        }

        $updated = $this->orderModel->updateStatus($orderId, $nextStatus);
        if (!$updated) {
            throw new RuntimeException('Order status update failed.');
        }

        if ($nextStatus === 'Delivered' && $shouldApplyReward) {
            $this->rewardService->awardMilestoneReward($customerId);
        } elseif (in_array($nextStatus, ['Cancelled', 'Failed'], true)) {
            $orderItems = $this->orderItemModel->getByOrder($orderId);
            $rewardItemsToRestore = [];
            foreach ($orderItems as $item) {
                if ((int) ($item['is_reward'] ?? 0) === 1) {
                    $rewardItemsToRestore[] = [
                        'product_id' => $item['product_id'],
                        'quantity' => $item['quantity'],
                    ];
                }
            }

            if ($rewardItemsToRestore !== []) {
                $this->rewardService->restoreCheckoutRewardItems($customerId, $rewardItemsToRestore);
            }
        }

        $logActorId = $actorUserId ?: $customerId;
        $this->logService->logOrderStatusChange(
            $logActorId,
            $orderId,
            $currentStatus,
            $nextStatus
        );
    }

    private function validateCreateOrderInput(int $customerId, int $addressId): void
    {
        if ($customerId <= 0 || $addressId <= 0) {
            throw new RuntimeException('Invalid customer or address.');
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

    private function calculatePreparedExchangeQuantity(array $preparedItems): int
    {
        $quantity = 0;
        foreach ($preparedItems as $item) {
            if (($item['purchase_type'] ?? '') === 'EXCHANGE') {
                $quantity += (int) ($item['quantity'] ?? 0);
            }
        }

        return $quantity;
    }

    private function calculateExpectedReturn(int $orderId): int
    {
        return $this->orderItemModel->sumExchangeQuantityByOrder($orderId);
    }

    private function resolveLegacyOrderPurchaseType(array $preparedItems): string
    {
        foreach ($preparedItems as $item) {
            if (($item['purchase_type'] ?? '') === 'EXCHANGE') {
                return 'EXCHANGE';
            }
        }

        return 'PURCHASE';
    }

    private function attachReturnExpectation(array $order): array
    {
        $expected = $this->calculateExpectedReturn((int) ($order['id'] ?? 0));
        $schedule = $this->deliveryScheduleService->getSlotState(
            $order['delivery_date'] ?? null,
            $order['time_slot'] ?? null
        );

        $order['expected_return'] = $expected;
        $order['requires_return'] = $expected > 0 ? 1 : 0;
        $order = array_merge($order, $schedule);

        return $order;
    }

    private function normalizePurchaseType(string $purchaseType): string
    {
        $normalized = strtoupper(trim($purchaseType));

        if (!in_array($normalized, ['EXCHANGE', 'PURCHASE'], true)) {
            throw new RuntimeException('Invalid purchase type.');
        }

        return $normalized;
    }

    private function normalizeSelectedCartItemIds(array $selectedCartItemIds): array
    {
        return array_values(array_filter(
            array_unique(array_map('intval', $selectedCartItemIds)),
            static function (int $cartItemId): bool {
                return $cartItemId > 0;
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
            'Out for Delivery' => ['Delivered', 'Failed'],
            'Delivered' => [],
            'Failed' => [],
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
}
