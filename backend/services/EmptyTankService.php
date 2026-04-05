<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/EmptyTank.php';
require_once __DIR__ . '/../models/OrderItem.php';

class EmptyTankService
{
    private EmptyTank $emptyTankModel;
    private OrderItem $orderItemModel;

    public function __construct()
    {
        $this->emptyTankModel = new EmptyTank();
        $this->orderItemModel = new OrderItem();
    }

    public function recordReturnedEmptiesForDeliveredOrder(int $orderId, bool $emptyReceived): void
    {
        if ($orderId <= 0) {
            throw new RuntimeException('Invalid order id for empty tank processing.');
        }

        // Empty tank inventory must only increase when delivery is confirmed received.
        if (!$emptyReceived) {
            return;
        }

        $items = $this->orderItemModel->getByOrder($orderId);
        foreach ($items as $item) {
            if (empty($item['return_empty'])) {
                continue;
            }

            $productId = (int) $item['product_id'];
            $quantity = (int) $item['quantity'];

            if ($productId <= 0 || $quantity <= 0) {
                continue;
            }

            $this->addReturnedEmptyQuantity($productId, $quantity);
        }
    }

    private function addReturnedEmptyQuantity(int $productId, int $quantity): void
    {
        if ($productId <= 0 || $quantity <= 0) {
            throw new RuntimeException('Invalid empty tank update payload.');
        }

        $existing = $this->emptyTankModel->findByProductId($productId);
        if ($existing === null) {
            $this->emptyTankModel->create($productId, 0);
        }

        $updated = $this->emptyTankModel->addQuantity($productId, $quantity);
        if (!$updated) {
            throw new RuntimeException('Unable to update empty tank quantity.');
        }
    }
}
