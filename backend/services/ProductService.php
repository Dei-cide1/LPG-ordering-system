<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/Product.php';

class ProductService
{
    private Product $productModel;

    public function __construct()
    {
        $this->productModel = new Product();
    }

    public function listAvailableProducts(): array
    {
        return $this->productModel->getAvailableProducts();
    }

    public function listAllProducts(): array
    {
        return $this->productModel->getAll();
    }

    public function getProductById(int $productId): ?array
    {
        return $this->productModel->findById($productId);
    }

    public function createProduct(array $data): int
    {
        $required = ['name', 'price_with_return', 'price_without_return'];
        foreach ($required as $field) {
            if (!array_key_exists($field, $data) || $data[$field] === '' || $data[$field] === null) {
                throw new RuntimeException('Missing product field: ' . $field);
            }
        }

        return $this->productModel->create($data);
    }

    public function updateProductStock(int $productId, int $stockQuantity): void
    {
        if ($stockQuantity < 0) {
            throw new RuntimeException('Stock quantity cannot be negative.');
        }

        $updated = $this->productModel->updateStock($productId, $stockQuantity);
        if (!$updated) {
            throw new RuntimeException('Product not found or stock unchanged.');
        }
    }

    public function updateProductStatus(int $productId, string $status): void
    {
        if (!in_array($status, ['available', 'unavailable'], true)) {
            throw new RuntimeException('Invalid product status.');
        }

        $updated = $this->productModel->updateStatus($productId, $status);
        if (!$updated) {
            throw new RuntimeException('Product not found or status unchanged.');
        }
    }

    public function prepareOrderItem(array $item): array
    {
        $productId = (int) ($item['product_id'] ?? 0);
        $quantity = (int) ($item['quantity'] ?? 0);
        $returnEmpty = !empty($item['return_empty']);

        if ($productId <= 0 || $quantity <= 0) {
            throw new RuntimeException('Invalid order item payload.');
        }

        $product = $this->productModel->findById($productId);
        if (!$product || $product['status'] !== 'available') {
            throw new RuntimeException('Product is unavailable: ' . $productId);
        }

        if ((int) $product['stock_quantity'] < $quantity) {
            throw new RuntimeException('Insufficient stock for product: ' . $productId);
        }

        $unitPrice = $returnEmpty ? (float) $product['price_with_return'] : (float) $product['price_without_return'];
        $subtotal = $unitPrice * $quantity;

        return [
            'product_id' => $productId,
            'quantity' => $quantity,
            'return_empty' => $returnEmpty,
            'unit_price' => $unitPrice,
            'subtotal' => $subtotal,
        ];
    }

    public function reduceStock(int $productId, int $quantity): int
    {
        if ($productId <= 0 || $quantity <= 0) {
            throw new RuntimeException('Invalid stock reduction payload.');
        }

        $product = $this->productModel->findById($productId);
        if (!$product || $product['status'] !== 'available') {
            throw new RuntimeException('Product is unavailable: ' . $productId);
        }

        $currentStock = (int) $product['stock_quantity'];
        if ($currentStock < $quantity) {
            throw new RuntimeException('Insufficient stock for product: ' . $productId);
        }

        $newStock = $currentStock - $quantity;
        $updated = $this->productModel->updateStock($productId, $newStock);

        if (!$updated && $currentStock !== $newStock) {
            throw new RuntimeException('Unable to update stock for product: ' . $productId);
        }

        if ($newStock === 0) {
            $this->productModel->updateStatus($productId, 'unavailable');
        }

        return $newStock;
    }

    public function reduceStockForItems(array $items): void
    {
        foreach ($items as $item) {
            $this->reduceStock((int) $item['product_id'], (int) $item['quantity']);
        }
    }
}
