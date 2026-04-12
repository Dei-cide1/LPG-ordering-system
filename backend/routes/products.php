<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../middleware/auth_jwt.php';
require_once __DIR__ . '/../middleware/validation.php';
require_once __DIR__ . '/../services/ProductService.php';

$authUser = require_auth(['customer']);
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');

$page = isset($_GET['page']) ? sanitize_int_input($_GET['page']) : null;
$perPage = isset($_GET['per_page']) ? sanitize_int_input($_GET['per_page']) : null;
$limit = null;
$offset = 0;

if ($page !== null || $perPage !== null) {
    if ($page === null || $page <= 0) {
        error_response('Invalid page.', 422);
    }

    if ($perPage === null || $perPage <= 0 || $perPage > 100) {
        error_response('Invalid per_page. Use 1 to 100.', 422);
    }

    $limit = $perPage;
    $offset = ($page - 1) * $perPage;
}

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

    $products = $productService->listAvailableProducts($limit, $offset);
    success_response(['products' => $products], 'Products retrieved successfully.');
} catch (RuntimeException $e) {
    error_response($e->getMessage(), 422);
} catch (Throwable $e) {
    error_response('Unable to retrieve products at the moment.', 500);
}
