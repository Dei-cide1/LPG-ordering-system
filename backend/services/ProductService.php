<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/Product.php';
require_once __DIR__ . '/ProductImageStorageFactory.php';

class ProductService
{
    private Product $productModel;
    private const LOW_STOCK_THRESHOLD = 10;
    private const ALLOWED_IMAGE_TYPES = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
    ];
    private ProductImageStorageFactory $productImageStorageFactory;

    public function __construct()
    {
        $this->productModel = new Product();
        $this->productImageStorageFactory = new ProductImageStorageFactory();
    }

    public function listAvailableProducts(?int $limit = null, int $offset = 0): array
    {
        return $this->productModel->getAvailableProducts($limit, $offset);
    }

    public function listRewardProducts(?int $limit = null, int $offset = 0): array
    {
        return $this->productModel->getAvailableRewardProducts($limit, $offset);
    }

    public function listAllProducts(?int $limit = null, int $offset = 0): array
    {
        return $this->productModel->getAll($limit, $offset);
    }

    public function countAllProducts(): int
    {
        return $this->productModel->countAll();
    }

    public function getProductByName(string $name): ?array
    {
        $normalized = trim($name);
        if ($normalized === '') {
            return null;
        }

        return $this->productModel->findByName($normalized);
    }

    public function getProductsByIds(array $ids): array
    {
        $products = $this->productModel->getByIds($ids);
        $mapped = [];
        foreach ($products as $product) {
            $mapped[(int) $product['id']] = $product;
        }

        return $mapped;
    }

    public function assertSellableProductIds(array $ids): void
    {
        $normalized = array_values(array_filter(
            array_unique(array_map('intval', $ids)),
            static fn(int $id): bool => $id > 0
        ));

        if ($normalized === []) {
            return;
        }

        $productsById = $this->getProductsByIds($normalized);
        foreach ($normalized as $productId) {
            $product = $productsById[$productId] ?? null;
            if (!$product) {
                throw new RuntimeException('Product does not exist: ' . $productId);
            }

            if (Product::isRewardRecord($product)) {
                throw new RuntimeException('Reward items cannot be purchased through cart or checkout.');
            }
        }
    }

    public function getProductById(int $productId): ?array
    {
        return $this->productModel->findById($productId);
    }

    public function listLowStockProducts(int $limit = 5): array
    {
        $products = $this->productModel->getLowStockProducts(self::LOW_STOCK_THRESHOLD, $limit);

        return array_map(
            static function (array $product): array {
                return [
                    'id' => (int) $product['id'],
                    'name' => (string) $product['name'],
                    'current_stock' => (int) $product['stock_quantity'],
                    'threshold' => self::LOW_STOCK_THRESHOLD,
                ];
            },
            $products
        );
    }

    public function getAvailableProductById(int $productId): array
    {
        $product = $this->productModel->findById($productId);
        if (
            !$product ||
            (string) $product['status'] !== 'available' ||
            Product::isRewardRecord($product)
        ) {
            throw new RuntimeException('Product not found.');
        }

        return $product;
    }

    public function assertCartQuantityAvailable(int $productId, int $quantity): array
    {
        if ($productId <= 0 || $quantity <= 0) {
            throw new RuntimeException('Invalid product or quantity.');
        }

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

        if ((int) ($product['stock_quantity'] ?? 0) <= 0) {
            throw new RuntimeException('Product is out of stock.');
        }

        if ((int) $product['stock_quantity'] < $quantity) {
            throw new RuntimeException('Requested quantity exceeds current stock.');
        }

        return $product;
    }

    public function createProduct(array $data): int
    {
        $required = ['name', 'price_with_return', 'price_without_return'];
        foreach ($required as $field) {
            if (!array_key_exists($field, $data) || $data[$field] === '' || $data[$field] === null) {
                throw new RuntimeException('Missing product field: ' . $field);
            }
        }

        $data['image'] = $this->normalizeImageUrl($data['image'] ?? null);
        $data['is_reward'] = !empty($data['is_reward']);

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

    public function updateProduct(int $productId, array $data): void
    {
        $product = $this->productModel->findById($productId);
        if (!$product) {
            throw new RuntimeException('Product not found.');
        }

        $required = ['name', 'price_with_return', 'price_without_return', 'stock_quantity', 'status'];
        foreach ($required as $field) {
            if (!array_key_exists($field, $data) || $data[$field] === '' || $data[$field] === null) {
                throw new RuntimeException('Missing product field: ' . $field);
            }
        }

        $priceWithReturn = (float) $data['price_with_return'];
        $priceWithoutReturn = (float) $data['price_without_return'];
        $stockQuantity = (int) $data['stock_quantity'];
        $status = (string) $data['status'];
        $isReward = !empty($data['is_reward']);

        if ($priceWithReturn < 0 || $priceWithoutReturn < 0) {
            throw new RuntimeException('Product prices cannot be negative.');
        }

        if ($stockQuantity < 0) {
            throw new RuntimeException('Stock quantity cannot be negative.');
        }

        if (!in_array($status, ['available', 'unavailable'], true)) {
            throw new RuntimeException('Invalid product status.');
        }

        $updated = $this->productModel->updateProduct($productId, [
            'name' => (string) $data['name'],
            'description' => $data['description'] ?? null,
            'size' => $data['size'] ?? null,
            'price_with_return' => $priceWithReturn,
            'price_without_return' => $priceWithoutReturn,
            'stock_quantity' => $stockQuantity,
            'image' => $this->normalizeImageUrl($data['image'] ?? ($product['image'] ?? null)),
            'is_reward' => $isReward,
            'status' => $status,
        ]);

        if (!$updated && $this->productModel->findById($productId) === null) {
            throw new RuntimeException('Product not found.');
        }
    }

    public function deleteProduct(int $productId): void
    {
        $product = $this->productModel->findById($productId);
        if (!$product) {
            throw new RuntimeException('Product not found.');
        }

        $updated = $this->productModel->updateStatus($productId, 'unavailable');
        if (!$updated && (string) $product['status'] !== 'unavailable') {
            throw new RuntimeException('Unable to mark product as unavailable.');
        }
    }

    public function updateImage(int $productId, array $file): string
    {
        $product = $this->productModel->findById($productId);
        if (!$product) {
            throw new RuntimeException('Product not found.');
        }

        if (!isset($file['error']) || (int) $file['error'] !== UPLOAD_ERR_OK) {
            throw new RuntimeException('Image upload failed.');
        }

        $size = (int) ($file['size'] ?? 0);
        if ($size <= 0 || $size > PRODUCT_IMAGE_MAX_BYTES) {
            throw new RuntimeException('Image must be 2MB or smaller.');
        }

        $tmpName = (string) ($file['tmp_name'] ?? '');
        $originalName = (string) ($file['name'] ?? '');
        $mimeType = $this->detectUploadedMimeType($tmpName);
        $extension = strtolower((string) pathinfo($originalName, PATHINFO_EXTENSION));
        $expectedExtension = self::ALLOWED_IMAGE_TYPES[$mimeType] ?? null;
        if ($expectedExtension === null || $expectedExtension !== $extension) {
            throw new RuntimeException('Image must be a JPG or PNG file.');
        }

        $imageUrl = $this->productImageStorageFactory
            ->create()
            ->store($productId, $file, (string) ($product['image'] ?? ''));
        $updated = $this->productModel->updateImage($productId, $imageUrl);
        if (!$updated && $this->productModel->findById($productId) === null) {
            throw new RuntimeException('Product not found.');
        }

        return $imageUrl;
    }

    public function prepareOrderItem(array $item): array
    {
        $productId = (int) ($item['product_id'] ?? 0);
        $quantity = (int) ($item['quantity'] ?? 0);
        $purchaseType = $this->normalizePurchaseType((string) ($item['purchase_type'] ?? 'PURCHASE'));

        if ($productId <= 0 || $quantity <= 0) {
            throw new RuntimeException('Invalid order item payload.');
        }

        $product = $this->productModel->findById($productId);
        if (!$product || $product['status'] !== 'available') {
            throw new RuntimeException('Product is unavailable: ' . $productId);
        }

        if (Product::isRewardRecord($product)) {
            throw new RuntimeException('Reward items cannot be purchased through cart or checkout.');
        }

        $unitPrice = $purchaseType === 'EXCHANGE' ? (float) $product['price_with_return'] : (float) $product['price_without_return'];
        $subtotal = $unitPrice * $quantity;

        return [
            'product_id' => $productId,
            'quantity' => $quantity,
            'purchase_type' => $purchaseType,
            'return_empty' => false,
            'unit_price' => $unitPrice,
            'subtotal' => $subtotal,
        ];
    }

    public function prepareOrderItems(array $items): array
    {
        if ($items === []) {
            return [];
        }

        $productIds = [];
        foreach ($items as $item) {
            $productIds[] = (int) ($item['product_id'] ?? 0);
        }

        $productsById = $this->getProductsByIds($productIds);
        $preparedItems = [];

        foreach ($items as $item) {
            $productId = (int) ($item['product_id'] ?? 0);
            $quantity = (int) ($item['quantity'] ?? 0);
            $purchaseType = $this->normalizePurchaseType((string) ($item['purchase_type'] ?? 'PURCHASE'));

            if ($productId <= 0 || $quantity <= 0) {
                throw new RuntimeException('Invalid order item payload.');
            }

            $product = $productsById[$productId] ?? null;
            if (!$product || $product['status'] !== 'available') {
                throw new RuntimeException('Product is unavailable: ' . $productId);
            }

            if (Product::isRewardRecord($product)) {
                throw new RuntimeException('Reward items cannot be purchased through cart or checkout.');
            }

            $unitPrice = $purchaseType === 'EXCHANGE' ? (float) $product['price_with_return'] : (float) $product['price_without_return'];
            $preparedItems[] = [
                'product_id' => $productId,
                'quantity' => $quantity,
                'purchase_type' => $purchaseType,
                'return_empty' => false,
                'unit_price' => $unitPrice,
                'subtotal' => $unitPrice * $quantity,
            ];
        }

        return $preparedItems;
    }

    public function reserveStockForItems(array $items): void
    {
        $aggregated = [];
        foreach ($items as $item) {
            $productId = (int) ($item['product_id'] ?? 0);
            $quantity = (int) ($item['quantity'] ?? 0);
            if ($productId <= 0 || $quantity <= 0) {
                continue;
            }

            $aggregated[$productId] = ($aggregated[$productId] ?? 0) + $quantity;
        }

        if ($aggregated === []) {
            return;
        }

        $productIds = array_keys($aggregated);
        sort($productIds, SORT_NUMERIC);
        $productsById = [];
        foreach ($this->productModel->getByIds($productIds, true) as $product) {
            $productsById[(int) $product['id']] = $product;
        }

        foreach ($aggregated as $productId => $quantity) {
            $product = $productsById[(int) $productId] ?? null;
            if (!$product || (string) ($product['status'] ?? '') !== 'available') {
                throw new RuntimeException('One or more items are unavailable.');
            }

            if ((int) ($product['stock_quantity'] ?? 0) < (int) $quantity) {
                throw new RuntimeException('One or more items are out of stock.');
            }
        }

        foreach ($aggregated as $productId => $quantity) {
            $updated = $this->productModel->decrementStock((int) $productId, (int) $quantity);
            if (!$updated) {
                throw new RuntimeException('One or more items are out of stock.');
            }
        }
    }

    private function normalizeImageUrl(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $imageUrl = trim((string) $value);
        if ($imageUrl === '') {
            return null;
        }

        if (
            filter_var($imageUrl, FILTER_VALIDATE_URL) === false &&
            !preg_match('#^/[A-Za-z0-9/_\-.]+$#', $imageUrl)
        ) {
            throw new RuntimeException('Product image must be a valid URL or root-relative asset path.');
        }

        return $imageUrl;
    }

    private function normalizePurchaseType(string $purchaseType): string
    {
        $normalized = strtoupper(trim($purchaseType));

        if (!in_array($normalized, ['EXCHANGE', 'PURCHASE'], true)) {
            throw new RuntimeException('Invalid purchase type.');
        }

        return $normalized;
    }

    private function detectUploadedMimeType(string $path): string
    {
        if ($path === '' || !is_file($path)) {
            throw new RuntimeException('Invalid uploaded file.');
        }

        if (function_exists('finfo_open')) {
            $finfo = finfo_open(FILEINFO_MIME_TYPE);
            if ($finfo !== false) {
                $mimeType = finfo_file($finfo, $path);
                finfo_close($finfo);
                if (is_string($mimeType) && $mimeType !== '') {
                    return $mimeType;
                }
            }
        }

        throw new RuntimeException('Unable to determine uploaded file type.');
    }

    private function sliceProducts(array $products, ?int $limit, int $offset): array
    {
        if ($offset > 0) {
            $products = array_slice($products, $offset);
        }

        if ($limit !== null) {
            $products = array_slice($products, 0, $limit);
        }

        return array_values($products);
    }
}
                'unit_price' => $unitPrice,
                'subtotal' => $unitPrice * $quantity,
            ];
        }

        return $preparedItems;
    }

    public function reserveStockForItems(array $items): void
    {
        $aggregated = [];
        foreach ($items as $item) {
            $productId = (int) ($item['product_id'] ?? 0);
            $quantity = (int) ($item['quantity'] ?? 0);
            if ($productId <= 0 || $quantity <= 0) {
                continue;
            }

            $aggregated[$productId] = ($aggregated[$productId] ?? 0) + $quantity;
        }

        if ($aggregated === []) {
            return;
        }

        $productIds = array_keys($aggregated);
        sort($productIds, SORT_NUMERIC);
        $productsById = [];
        foreach ($this->productModel->getByIds($productIds, true) as $product) {
            $productsById[(int) $product['id']] = $product;
        }

        foreach ($aggregated as $productId => $quantity) {
            $product = $productsById[(int) $productId] ?? null;
            if (!$product || (string) ($product['status'] ?? '') !== 'available') {
                $productName = (string) ($product['name'] ?? 'Product #' . $productId);
                throw new RuntimeException($productName . ' is no longer available.');
            }

            $currentStock = (int) ($product['stock_quantity'] ?? 0);
            if ($currentStock < (int) $quantity) {
                $productName = (string) ($product['name'] ?? 'Product #' . $productId);
                if ($currentStock <= 0) {
                    throw new RuntimeException($productName . ' is currently out of stock.');
                }
                throw new RuntimeException(
                    $productName . ' only has ' . $currentStock .
                    ' unit' . ($currentStock === 1 ? '' : 's') .
                    ' available (you requested ' . $quantity . ').'
                );
            }
        }

        foreach ($aggregated as $productId => $quantity) {
            $updated = $this->productModel->decrementStock((int) $productId, (int) $quantity);
            if (!$updated) {
                throw new RuntimeException('Insufficient stock. Please try again.');
            }
        }
    }

    private function normalizeImageUrl(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $imageUrl = trim((string) $value);
        if ($imageUrl === '') {
            return null;
        }

        if (
            filter_var($imageUrl, FILTER_VALIDATE_URL) === false &&
            !preg_match('#^/[A-Za-z0-9/_\-.]+$#', $imageUrl)
        ) {
            throw new RuntimeException('Product image must be a valid URL or root-relative asset path.');
        }

        return $imageUrl;
    }

    private function normalizePurchaseType(string $purchaseType): string
    {
        $normalized = strtoupper(trim($purchaseType));
        if (!in_array($normalized, ['EXCHANGE', 'PURCHASE'], true)) {
            throw new RuntimeException('Invalid purchase type.');
        }

        return $normalized;
    }

    private function detectUploadedMimeType(string $path): string
    {
        if ($path === '' || !is_file($path)) {
            throw new RuntimeException('Invalid uploaded file.');
        }

        if (function_exists('finfo_open')) {
            $finfo = finfo_open(FILEINFO_MIME_TYPE);
            if ($finfo !== false) {
                $mimeType = finfo_file($finfo, $path);
                finfo_close($finfo);
                if (is_string($mimeType) && $mimeType !== '') {
                    return $mimeType;
                }
            }
        }

        throw new RuntimeException('Unable to determine uploaded file type.');
    }

    private function sliceProducts(array $products, ?int $limit, int $offset): array
    {
        if ($offset > 0) {
            $products = array_slice($products, $offset);
        }

        if ($limit !== null) {
            $products = array_slice($products, 0, $limit);
        }

        return array_values($products);
    }
}
