<?php

declare(strict_types=1);

require_once __DIR__ . '/../../helpers/utils.php';
require_once __DIR__ . '/../../middleware/auth_jwt.php';
require_once __DIR__ . '/../../middleware/role_check.php';
require_once __DIR__ . '/../../services/ProductService.php';

require_method('GET');

$authUser = require_auth();
enforce_roles((string) $authUser['role'], ['customer']);

$productService = new ProductService();

try {
    $products = $productService->listAvailableProducts();
    success_response(['products' => $products], 'Products retrieved successfully.');
} catch (Throwable $e) {
    error_response('Unable to retrieve products at the moment.', 500);
}
