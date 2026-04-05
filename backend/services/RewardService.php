<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/Order.php';
require_once __DIR__ . '/../models/Reward.php';

class RewardService
{
    private const REWARD_INTERVAL = 5;

    private Order $orderModel;
    private Reward $rewardModel;

    public function __construct()
    {
        $this->orderModel = new Order();
        $this->rewardModel = new Reward();
    }

    public function countCompletedOrders(int $customerId): int
    {
        if ($customerId <= 0) {
            throw new RuntimeException('Invalid customer id.');
        }

        return $this->orderModel->countDeliveredByCustomer($customerId);
    }

    public function isRewardMilestoneReached(int $completedBeforeCurrentOrder): bool
    {
        return $completedBeforeCurrentOrder > 0
            && ($completedBeforeCurrentOrder % self::REWARD_INTERVAL) === 0;
    }

    public function hasRewardForOrder(int $orderId): bool
    {
        if ($orderId <= 0) {
            throw new RuntimeException('Invalid order id.');
        }

        return $this->rewardModel->hasByOrder($orderId);
    }

    public function logReward(array $data): int
    {
        $required = ['customer_id', 'order_id', 'trigger_order', 'reward_order'];
        foreach ($required as $field) {
            if (!array_key_exists($field, $data)) {
                throw new RuntimeException('Missing reward log field: ' . $field);
            }
        }

        $customerId = (int) $data['customer_id'];
        $orderId = (int) $data['order_id'];
        $triggerOrder = (int) $data['trigger_order'];
        $rewardOrder = (int) $data['reward_order'];

        if ($customerId <= 0 || $orderId <= 0 || $triggerOrder <= 0 || $rewardOrder <= 0) {
            throw new RuntimeException('Invalid reward log payload.');
        }

        if ($this->rewardModel->hasByOrder($orderId)) {
            return 0;
        }

        return $this->rewardModel->createLog($customerId, $orderId, $triggerOrder, $rewardOrder);
    }

    public function getRewardHistory(int $customerId): array
    {
        if ($customerId <= 0) {
            throw new RuntimeException('Invalid customer id.');
        }

        return $this->rewardModel->getHistoryByCustomer($customerId);
    }

    public function getRewardProgress(int $customerId): array
    {
        $completed = $this->countCompletedOrders($customerId);

        $next = (int) (ceil(max(1, $completed) / self::REWARD_INTERVAL) * self::REWARD_INTERVAL);
        if ($completed > 0 && ($completed % self::REWARD_INTERVAL) === 0) {
            $next = $completed;
        }

        $latest = $this->rewardModel->getLatestByCustomer($customerId);

        return [
            'completed_orders' => $completed,
            'next_reward_at' => $next,
            'orders_left' => max(0, $next - $completed),
            'last_reward_at' => $latest ? (int) $latest['trigger_order'] : null,
        ];
    }
}
