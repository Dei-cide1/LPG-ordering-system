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

        $existingItem = $this->cartItemModel->findByCustomerAndProduct($customerId, $productId, $purchaseType);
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

    public function removeItem(int $customerId, int $productId, ?string $purchaseType = null, int $cartItemId = 0): array
    {
        if ($customerId <= 0 || ($productId <= 0 && $cartItemId <= 0)) {
            throw new RuntimeException('Invalid customer, product id, or cart item id.');
        }

        $removed = false;
        if ($cartItemId > 0) {
            $removed = $this->cartItemModel->deleteByCustomerAndId($customerId, $cartItemId);
        } else {
            $normalizedPurchaseType = $purchaseType !== null && $purchaseType !== ''
                ? $this->normalizePurchaseType($purchaseType)
                : null;
            $removed = $this->cartItemModel->deleteByCustomerAndProduct($customerId, $productId, $normalizedPurchaseType);
        }
        if (!$removed) {
            throw new RuntimeException('Cart item not found.');
        }

        return $this->computeCartTotal($customerId);
    }

    public function updateQuantity(int $customerId, int $productId, int $quantity, string $purchaseType, int $cartItemId = 0): array
    {
        if ($cartItemId <= 0) {
            $this->validateCartPayload($customerId, $productId, $quantity);
        } elseif ($customerId <= 0 || $quantity <= 0) {
            throw new RuntimeException('Invalid customer, cart item, or quantity.');
        }

        $purchaseType = $this->normalizePurchaseType($purchaseType);

        $existingItem = $cartItemId > 0
            ? $this->cartItemModel->findByIdAndCustomer($customerId, $cartItemId)
            : $this->cartItemModel->findByCustomerAndProduct($customerId, $productId, $purchaseType);
        if (!$existingItem) {
            throw new RuntimeException('Cart item not found.');
        }

        $productId = (int) $existingItem['product_id'];
        $this->validateProductStock($productId, $quantity);

        if ((string) $existingItem['purchase_type'] !== $purchaseType) {
            $conflict = $this->cartItemModel->findByCustomerAndProduct($customerId, $productId, $purchaseType);
            if ($conflict && (int) $conflict['id'] !== (int) $existingItem['id']) {
                $mergedQuantity = (int) $conflict['quantity'] + $quantity;
                $this->validateProductStock($productId, $mergedQuantity);

                $updatedConflict = $this->cartItemModel->updateItem((int) $conflict['id'], $mergedQuantity, $purchaseType);
                if (!$updatedConflict && (int) $conflict['quantity'] !== $mergedQuantity) {
                    throw new RuntimeException('Unable to update cart item.');
                }

                $removedOriginal = $this->cartItemModel->deleteByCustomerAndId($customerId, (int) $existingItem['id']);
                if (!$removedOriginal) {
                    throw new RuntimeException('Unable to update cart item.');
                }

                return $this->computeCartTotal($customerId);
            }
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
        $itemIdsToRemove = [];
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
                $cartItemId = (int) ($item['id'] ?? 0);
                if ($cartItemId > 0) {
                    $itemIdsToRemove[] = $cartItemId;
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

        if ($itemIdsToRemove !== []) {
            $this->cartItemModel->clearByCustomerIdAndItemIds($customerId, $itemIdsToRemove);
        }

        return $sanitizedItems;
    }

}
