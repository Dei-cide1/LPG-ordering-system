<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/Order.php';
require_once __DIR__ . '/../models/Reward.php';

class RewardService
{
    private Order $orderModel;
    private Reward $rewardModel;

    public function __construct()
    {
        $this->orderModel = new Order();
        $this->rewardModel = new Reward();
    }

    public function trackCompletedOrders(int $customerId): array
    {
        if ($customerId <= 0) {
            throw new RuntimeException('Invalid customer id.');
        }

        $deliveredOrders = $this->orderModel->getDeliveredByCustomer($customerId);
        if ($deliveredOrders === []) {
            return [
                'generated_reward_ids' => [],
                'delivered_count' => 0,
            ];
        }

        $generatedRewardIds = [];
        $deliveredCount = count($deliveredOrders);

        // Generate reward for each 5th delivered order (5, 10, 15, ...).
        for ($milestone = 5; $milestone <= $deliveredCount; $milestone += 5) {
            $milestoneOrder = $deliveredOrders[$milestone - 1];
            $milestoneOrderId = (int) $milestoneOrder['id'];

            // Duplicate-abuse guard: never generate twice for the same milestone order.
            if ($this->rewardModel->hasByOrder($milestoneOrderId)) {
                continue;
            }

            $generatedRewardIds[] = $this->rewardModel->createForOrder($customerId, $milestoneOrderId);
        }

        return [
            'generated_reward_ids' => $generatedRewardIds,
            'delivered_count' => $deliveredCount,
        ];
    }

    public function markRedeemed(int $rewardId): void
    {
        if ($rewardId <= 0) {
            throw new RuntimeException('Invalid reward id.');
        }

        $updated = $this->rewardModel->markRedeemed($rewardId);
        if (!$updated) {
            throw new RuntimeException('Reward not found or already redeemed.');
        }
    }

    public function getByCustomer(int $customerId): array
    {
        if ($customerId <= 0) {
            throw new RuntimeException('Invalid customer id.');
        }

        return $this->rewardModel->getByCustomer($customerId);
    }
}
