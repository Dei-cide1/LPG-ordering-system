<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/CartItem.php';
require_once __DIR__ . '/../models/Product.php';

class CartService
{
    private CartItem $cartItemModel;
    private Product $productModel;

    public function __construct()
    {
        $this->cartItemModel = new CartItem();
        $this->productModel = new Product();
    }

    public function addItem(int $customerId, int $productId, int $quantity, string $purchaseType): array
    {
        $this->validateCartPayload($customerId, $productId, $quantity);
        $purchaseType = $this->normalizePurchaseType($purchaseType);
        $this->validateProductExists($productId);

        $existingItem = $this->cartItemModel->findByCustomerAndProduct($customerId, $productId);
        if ($existingItem) {
            $newQuantity = (int) $existingItem['quantity'] + $quantity;
            $this->cartItemModel->updateItem((int) $existingItem['id'], $newQuantity, $purchaseType);
        } else {
            $this->cartItemModel->createItem($customerId, $productId, $quantity, $purchaseType);
        }

        return $this->computeCartTotal($customerId);
    }

    public function removeItem(int $customerId, int $productId): array
    {
        if ($customerId <= 0 || $productId <= 0) {
            throw new RuntimeException('Invalid customer or product id.');
        }

        $removed = $this->cartItemModel->deleteByCustomerAndProduct($customerId, $productId);
        if (!$removed) {
            throw new RuntimeException('Cart item not found.');
        }

        return $this->computeCartTotal($customerId);
    }

    public function updateQuantity(int $customerId, int $productId, int $quantity, string $purchaseType): array
    {
        $this->validateCartPayload($customerId, $productId, $quantity);
        $purchaseType = $this->normalizePurchaseType($purchaseType);
        $this->validateProductExists($productId);

        $existingItem = $this->cartItemModel->findByCustomerAndProduct($customerId, $productId);
        if (!$existingItem) {
            throw new RuntimeException('Cart item not found.');
        }

        $updated = $this->cartItemModel->updateItem((int) $existingItem['id'], $quantity, $purchaseType);
        if (!$updated && (int) $existingItem['quantity'] !== $quantity) {
            throw new RuntimeException('Unable to update cart item.');
        }

        return $this->computeCartTotal($customerId);
    }

    public function computeCartTotal(int $customerId): array
    {
        if ($customerId <= 0) {
            throw new RuntimeException('Invalid customer id.');
        }

        $items = $this->cartItemModel->getDetailedByCustomerId($customerId);
        $rewardProductIds = [];
        foreach ($items as $item) {
            if (Product::isRewardRecord([
                'is_reward' => $item['is_reward'] ?? 0,
                'name' => $item['product_name'] ?? '',
            ])) {
                $rewardProductIds[] = (int) $item['product_id'];
            }
        }

        if ($rewardProductIds !== []) {
            $this->cartItemModel->clearByCustomerIdAndProductIds($customerId, $rewardProductIds);
            $items = array_values(array_filter($items, static function (array $item): bool {
                return !Product::isRewardRecord([
                    'is_reward' => $item['is_reward'] ?? 0,
                    'name' => $item['product_name'] ?? '',
                ]);
            }));
        }

        $total = 0.0;

        foreach ($items as &$item) {
            $purchaseType = $this->normalizePurchaseType((string) ($item['purchase_type'] ?? 'PURCHASE'));
            $item['purchase_type'] = $purchaseType;
            $item['return_empty'] = 0;
            $unitPrice = $purchaseType === 'EXCHANGE'
                ? (float) $item['price_with_return']
                : (float) $item['price_without_return'];

            $subtotal = $unitPrice * (int) $item['quantity'];
            $item['unit_price'] = $unitPrice;
            $item['subtotal'] = round($subtotal, 2);
            $total += $subtotal;
        }
        unset($item);

        return [
            'items' => $items,
            'total' => round($total, 2),
        ];
    }

    private function validateProductExists(int $productId): array
    {
        $product = $this->productModel->findById($productId);
        if (!$product) {
            throw new RuntimeException('Product does not exist.');
        }

        if (Product::isRewardRecord($product)) {
            throw new RuntimeException('Reward items cannot be added to the paid cart.');
        }

        if ((string) ($product['status'] ?? '') !== 'available') {
            throw new RuntimeException('Product is unavailable.');
        }

        return $product;
    }

    private function validateCartPayload(int $customerId, int $productId, int $quantity): void
    {
        if ($customerId <= 0 || $productId <= 0) {
            throw new RuntimeException('Invalid customer or product id.');
        }

        if ($quantity <= 0) {
            throw new RuntimeException('Quantity must be greater than zero.');
        }
    }

    private function normalizePurchaseType(string $purchaseType): string
    {
        $normalized = strtoupper(trim($purchaseType));

        if (!in_array($normalized, ['EXCHANGE', 'PURCHASE'], true)) {
            throw new RuntimeException('Invalid purchase type.');
        }

        return $normalized;
    }

}
