<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../middleware/auth_jwt.php';
require_once __DIR__ . '/../middleware/validation.php';
require_once __DIR__ . '/../services/ProductService.php';

$authUser = require_auth(['customer']);
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');

if ($method !== 'GET') {
    header('Allow: GET');
    error_response('Method not allowed.', 405);
}

$productService = new ProductService();
$productIdSegment = $segments[1] ?? null;

try {
    if ($productIdSegment !== null && $productIdSegment !== '') {
        $productId = sanitize_int_input($productIdSegment);
        if ($productId <= 0) {
            error_response('Invalid product id.', 422);
        }

        $product = $productService->getProductById($productId);
        if (!$product || (string) $product['status'] !== 'available') {
            error_response('Product not found.', 404);
        }

        success_response(['product' => $product], 'Product retrieved successfully.');
    }

    $products = $productService->listAvailableProducts();
    success_response(['products' => $products], 'Products retrieved successfully.');
} catch (RuntimeException $e) {
    error_response($e->getMessage(), 422);
} catch (Throwable $e) {
    error_response('Unable to retrieve products at the moment.', 500);
}
