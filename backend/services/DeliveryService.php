<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../models/Delivery.php';
require_once __DIR__ . '/../models/Order.php';
require_once __DIR__ . '/../models/Product.php';
require_once __DIR__ . '/../models/Transaction.php';
require_once __DIR__ . '/../models/InventoryMovement.php';
require_once __DIR__ . '/OrderService.php';
require_once __DIR__ . '/DeliveryScheduleService.php';
require_once __DIR__ . '/TransactionService.php';

class DeliveryService
{
    private PDO $db;
    private Delivery $deliveryModel;
    private Order $orderModel;
    private Transaction $transactionModel;
    private Product $productModel;
    private InventoryMovement $inventoryMovementModel;
    private OrderService $orderService;
    private DeliveryScheduleService $deliveryScheduleService;
    private TransactionService $transactionService;

    public function __construct()
    {
        $this->db                     = Database::getConnection();
        $this->deliveryModel          = new Delivery();
        $this->orderModel             = new Order();
        $this->transactionModel       = new Transaction();
        $this->productModel           = new Product();
        $this->inventoryMovementModel = new InventoryMovement();
        $this->orderService           = new OrderService();
        $this->deliveryScheduleService = new DeliveryScheduleService();
        $this->transactionService     = new TransactionService();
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

            // Compute expected empty qty upfront so the delivery row carries it from day 1.
            // Only EXCHANGE orders require empties; PURCHASE orders remain 0.
            $expectedEmptyQty = 0;
            if ((string) $order['purchase_type'] === 'EXCHANGE') {
                $exchangeItems = $this->orderModel->getExchangeItems($orderId);
                foreach ($exchangeItems as $item) {
                    $expectedEmptyQty += (int) $item['quantity'];
                }
            }

            $deliveryId = $this->deliveryModel->assignOrUpdate($orderId, $staffId, $expectedEmptyQty, $notes);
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

    /**
     * Completes a delivery with optional empty cylinder reconciliation.
     *
     * @param int $actualEmptyQty Empties the rider physically received.
     *                            Pass -1 (default) when not applicable or not captured
     *                            (treated as full return = no missing cylinders).
     *
     * Flow:
     *   1. Clamp actual to [0, expected] — riders cannot fabricate returns.
     *   2. Compute missing = expected - actual.
     *   3. If missing > 0, compute additional_charge = (price_without_return - unit_price) × missing.
     *   4. Write reconciliation columns to deliveries row.
     *   5. Write additional_charge to transactions row (amount stays immutable).
     *   6. Confirm order status and payment.
     */
    public function completeDelivery(int $staffId, int $orderId, int $actualEmptyQty = -1): void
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

            // --- Reconciliation ---
            $expectedEmptyQty = (int) ($delivery['expected_empty_qty'] ?? 0);

            // -1 sentinel = caller did not supply qty → assume full return (no penalty)
            $resolvedActualQty = ($actualEmptyQty >= 0) ? $actualEmptyQty : $expectedEmptyQty;

            // Clamp: rider cannot return more than expected
            $resolvedActualQty = min($resolvedActualQty, $expectedEmptyQty);

            $missingEmptyQty  = max(0, $expectedEmptyQty - $resolvedActualQty);
            $additionalCharge = 0.0;

            if ($missingEmptyQty > 0) {
                $exchangeItems    = $this->orderModel->getExchangeItems($orderId);
                $additionalCharge = round(
                    $this->computePriceDifferential($exchangeItems) * $missingEmptyQty,
                    2
                );
            }

            // Write reconciliation to delivery row (also stamps delivered_at)
            $updated = $this->deliveryModel->completeWithReconciliation(
                (int) $delivery['id'],
                $resolvedActualQty,
                $missingEmptyQty,
                $additionalCharge
            );
            if (!$updated) {
                throw new RuntimeException('Unable to update delivery completion.');
            }

            // Write additional_charge to transaction BEFORE confirming payment.
            // transactions.amount is NEVER mutated — it reflects the checkout total.
            if ($additionalCharge > 0) {
                $this->transactionService->applyReconciliationCharge($orderId, $additionalCharge);
            }

            $this->orderService->completeOrderDelivery($orderId, $staffId);
            $this->transactionService->confirmPaymentOnDelivery($orderId, $staffId);

            // --- Empty cylinder inventory lifecycle ---
            // Only applies to EXCHANGE deliveries where the rider actually received empties.
            // We use resolvedActualQty (what the rider physically received), NOT expected.
            // Failed deliveries skip this block entirely — no empties were exchanged.
            if ($resolvedActualQty > 0) {
                $exchangeItems = $this->orderModel->getExchangeItems($orderId);

                // Build a per-product map of expected EXCHANGE quantities.
                $expectedByProduct = [];
                foreach ($exchangeItems as $item) {
                    $pid = (int) $item['product_id'];
                    $expectedByProduct[$pid] = ($expectedByProduct[$pid] ?? 0) + (int) $item['quantity'];
                }

                // Distribute the actual received qty proportionally across products.
                // Most orders have one product; multi-product EXCHANGE is handled gracefully.
                $remaining = $resolvedActualQty;
                foreach ($expectedByProduct as $pid => $expectedQty) {
                    if ($remaining <= 0) {
                        break;
                    }

                    $applyQty = min($remaining, $expectedQty);
                    $this->productModel->incrementEmptyStock($pid, $applyQty);

                    $this->inventoryMovementModel->log(
                        $pid,
                        'RETURN_EMPTY',
                        $applyQty,
                        $orderId,
                        'delivery',
                        null,
                        $staffId
                    );

                    $remaining -= $applyQty;
                }
            }

            $this->db->commit();
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $e;
        }
    }

    /**
     * Computes the per-unit price differential for missing empty cylinder penalty.
     * differential = price_without_return (full purchase) - unit_price (exchange at checkout)
     * Uses the first EXCHANGE item; assumes uniform differential across items in the order.
     */
    private function computePriceDifferential(array $exchangeItems): float
    {
        if (empty($exchangeItems)) {
            return 0.0;
        }

        $item          = $exchangeItems[0];
        $purchasePrice = (float) ($item['price_without_return'] ?? 0);
        $exchangePrice = (float) ($item['unit_price'] ?? 0);

        return max(0.0, $purchasePrice - $exchangePrice);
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
                    'cylinder_qty' => 0,
                    'order_created_at'       => $row['order_created_at'],
                    'customer_name'          => $row['delivery_name'],
                    'contact_number'         => $row['delivery_phone'],
                    'full_address'           => implode(', ', $fullAddressParts),
                    'payment_status'         => $row['payment_status'],
                    'cancellation_reason'    => $row['cancellation_reason'],
                    'expected_empty_qty'     => (int) ($row['expected_empty_qty'] ?? 0),
                    'actual_empty_qty'       => (int) ($row['actual_empty_qty'] ?? 0),
                    'missing_empty_qty'      => (int) ($row['missing_empty_qty'] ?? 0),
                    'additional_charge'      => (float) ($row['additional_charge'] ?? 0),
                    'reconciliation_status'  => (string) ($row['reconciliation_status'] ?? 'NONE'),
                    'items'                  => [],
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
