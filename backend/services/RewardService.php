<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/Order.php';

class RewardService
{
    private Order $orderModel;

    public function __construct()
    {
        $this->orderModel = new Order();
    }

    public function shouldApplyReward(int $customerId): bool
    {
        if ($customerId <= 0) {
            throw new RuntimeException('Invalid customer id.');
        }

        $deliveredOrders = $this->orderModel->getDeliveredByCustomer($customerId);
        $completedOrders = count($deliveredOrders);
        if ($completedOrders === 0) {
            return false;
        }

        // Apply on NEXT order after every 5 completed Delivered orders.
        return ($completedOrders % 5) === 0;
    }
}
