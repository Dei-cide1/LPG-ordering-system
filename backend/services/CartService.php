<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/CartItem.php';
require_once __DIR__ . '/../models/Product.php';
require_once __DIR__ . '/ProductService.php';

class CartService
{
    private CartItem $cartItemModel;
    private Product $productModel;
    private ProductService $productService;

    public function __construct()
    {
        $this->cartItemModel = new CartItem();
        $this->productModel = new Product();
        $this->productService = new ProductService();
    }

    public function addItem(int $customerId, int $productId, int $quantity, string $purchaseType): array
    {
        $this->validateCartPayload($customerId, $productId, $quantity);
        $purchaseType = $this->normalizePurchaseType($purchaseType);

        $existingItem = $this->cartItemModel->findByCustomerAndProduct($customerId, $productId);
        if ($existingItem) {
            $newQuantity = (int) $existingItem['quantity'] + $quantity;
            $this->validateProductStock($productId, $newQuantity);
            $this->cartItemModel->updateItem((int) $existingItem['id'], $newQuantity, $purchaseType);
        } else {
            $this->validateProductStock($productId, $quantity);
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
        $this->validateProductStock($productId, $quantity);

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
        $items = $this->sanitizeCartItemsForStock($customerId, $items);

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

    private function validateProductStock(int $productId, int $quantity): array
    {
        return $this->productService->assertCartQuantityAvailable($productId, $quantity);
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

    private function sanitizeCartItemsForStock(int $customerId, array $items): array
    {
        $productIdsToRemove = [];
        $sanitizedItems = [];

        foreach ($items as $item) {
            $productId = (int) ($item['product_id'] ?? 0);
            $quantity = (int) ($item['quantity'] ?? 0);
            $purchaseType = $this->normalizePurchaseType((string) ($item['purchase_type'] ?? 'PURCHASE'));
            $isReward = Product::isRewardRecord([
                'is_reward' => $item['is_reward'] ?? 0,
                'name' => $item['product_name'] ?? '',
            ]);
            $isAvailable = (string) ($item['product_status'] ?? '') === 'available';
            $currentStock = (int) ($item['stock_quantity'] ?? 0);

            if ($productId <= 0 || $quantity <= 0 || $isReward || !$isAvailable || $currentStock <= 0) {
                if ($productId > 0) {
                    $productIdsToRemove[] = $productId;
                }
                continue;
            }

            if ($quantity > $currentStock) {
                $this->cartItemModel->updateItem((int) $item['id'], $currentStock, $purchaseType);
                $item['quantity'] = $currentStock;
            }

            $item['purchase_type'] = $purchaseType;
            $sanitizedItems[] = $item;
        }

        if ($productIdsToRemove !== []) {
            $this->cartItemModel->clearByCustomerIdAndProductIds($customerId, $productIdsToRemove);
        }

        return $sanitizedItems;
    }

}
