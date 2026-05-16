<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/Order.php';
require_once __DIR__ . '/../models/Product.php';
require_once __DIR__ . '/../models/RewardLedger.php';
require_once __DIR__ . '/ProductService.php';

class RewardService
{
    private const REWARD_INTERVAL = 5;
    private const DEFAULT_REWARD_PRODUCT_NAME = 'free soap';

    private Order $orderModel;
    private ProductService $productService;
    private RewardLedger $rewardLedgerModel;

    public function __construct()
    {
        $this->orderModel = new Order();
        $this->productService = new ProductService();
        $this->rewardLedgerModel = new RewardLedger();
    }

    public function countCompletedOrders(int $customerId): int
    {
        if ($customerId <= 0) {
            throw new RuntimeException('Invalid customer id.');
        }

        return $this->orderModel->countDeliveredByCustomer($customerId);
    }

    public function isRewardMilestoneReached(int $completedOrderCount): bool
    {
        return $completedOrderCount > 0
            && ($completedOrderCount % self::REWARD_INTERVAL) === 0;
    }

    public function awardMilestoneReward(int $customerId, int $quantity = 1): void
    {
        if ($customerId <= 0 || $quantity <= 0) {
            throw new RuntimeException('Invalid reward award payload.');
        }

        $defaultRewardProduct = $this->resolveDefaultRewardProduct();
        if ($defaultRewardProduct === null) {
            return;
        }

        $this->rewardLedgerModel->incrementQuantity($customerId, (int) $defaultRewardProduct['id'], $quantity);
    }

    public function getRewardProgress(int $customerId): array
    {
        if ($customerId <= 0) {
            throw new RuntimeException('Invalid customer id.');
        }

        $completed = $this->countCompletedOrders($customerId);
        $next = (int) (ceil(max(1, $completed) / self::REWARD_INTERVAL) * self::REWARD_INTERVAL);
        if ($completed > 0 && ($completed % self::REWARD_INTERVAL) === 0) {
            $next = $completed + self::REWARD_INTERVAL;
        }

        return [
            'completed_orders' => $completed,
            'next_reward_at' => $next,
            'orders_left' => max(0, $next - $completed),
            'available_redemptions' => $this->rewardLedgerModel->getTotalAvailableQuantity($customerId),
        ];
    }

    public function getRewardCatalog(int $customerId): array
    {
        if ($customerId <= 0) {
            throw new RuntimeException('Invalid customer id.');
        }

        $products = $this->productService->listRewardProducts();
        $balances = $this->rewardLedgerModel->getBalanceMapByCustomer($customerId);
        $availableRedemptions = 0;

        $products = array_map(static function (array $product) use ($balances, &$availableRedemptions): array {
            $availableQuantity = (int) (($balances[(int) $product['id']]['quantity'] ?? 0));
            $availableRedemptions += $availableQuantity;
            $product['available_quantity'] = $availableQuantity;

            return $product;
        }, $products);

        return [
            'available_redemptions' => $availableRedemptions,
            'products' => $products,
        ];
    }

    public function getRewardLedger(int $customerId): array
    {
        if ($customerId <= 0) {
            throw new RuntimeException('Invalid customer id.');
        }

        return $this->rewardLedgerModel->getBalancesByCustomer($customerId);
    }

    public function getRewardHistory(int $customerId): array
    {
        if ($customerId <= 0) {
            throw new RuntimeException('Invalid customer id.');
        }

        return $this->orderModel->getDeliveredWithRewardsByCustomer($customerId);
    }

    public function prepareCheckoutRewardItems(int $customerId, bool $redeemRewards, bool $forUpdate = false): array
    {
        if (!$redeemRewards) {
            return [];
        }

        $balances = $this->rewardLedgerModel->getBalanceMapByCustomer($customerId, $forUpdate);
        if ($balances === []) {
            return [];
        }

        $requestedProductIds = array_keys($balances);
        $productsById = $this->productService->getProductsByIds($requestedProductIds);
        $preparedItems = [];

        foreach ($balances as $productId => $balance) {
            $quantity = (int) ($balance['quantity'] ?? 0);
            if ($quantity <= 0) {
                continue;
            }

            $product = $productsById[$productId] ?? null;
            if (!$product || (string) ($product['status'] ?? '') !== 'available' || !Product::isRewardRecord($product)) {
                throw new RuntimeException('Reward ledger contains an invalid reward product.');
            }

            $preparedItems[] = [
                'product_id' => $productId,
                'quantity' => $quantity,
                'purchase_type' => 'PURCHASE',
                'return_empty' => false,
                'unit_price' => 0.0,
                'subtotal' => 0.0,
            ];
        }

        return $preparedItems;
    }

    public function consumeCheckoutRewardItems(int $customerId, array $preparedRewardItems): void
    {
        foreach ($preparedRewardItems as $item) {
            $productId = (int) ($item['product_id'] ?? 0);
            $quantity = (int) ($item['quantity'] ?? 0);
            if ($productId <= 0 || $quantity <= 0) {
                throw new RuntimeException('Invalid reward deduction payload.');
            }

            $updated = $this->rewardLedgerModel->decrementQuantity($customerId, $productId, $quantity);
            if (!$updated) {
                throw new RuntimeException('Unable to deduct redeemed reward quantity.');
            }
        }
    }

    public function restoreCheckoutRewardItems(int $customerId, array $rewardItems): void
    {
        foreach ($rewardItems as $item) {
            $productId = (int) ($item['product_id'] ?? 0);
            $quantity = (int) ($item['quantity'] ?? 0);
            if ($productId <= 0 || $quantity <= 0) {
                continue;
            }

            $this->rewardLedgerModel->incrementQuantity($customerId, $productId, $quantity);
        }
    }

    private function resolveDefaultRewardProduct(): ?array
    {
        $rewardProducts = $this->productService->listRewardProducts();
        if ($rewardProducts === []) {
            return null;
        }

        foreach ($rewardProducts as $product) {
            $name = strtolower(trim((string) ($product['name'] ?? '')));
            if ($name === self::DEFAULT_REWARD_PRODUCT_NAME) {
                return $product;
            }
        }

        return $rewardProducts[0] ?? null;
    }
}
