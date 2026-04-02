<?php

declare(strict_types=1);

require_once __DIR__ . '/../../helpers/utils.php';
require_once __DIR__ . '/../../middleware/auth_jwt.php';
require_once __DIR__ . '/../../middleware/role_check.php';
require_once __DIR__ . '/../../middleware/validation.php';
require_once __DIR__ . '/../../services/ProductService.php';

$authUser = require_auth();
enforce_roles((string) $authUser['role'], ['customer']);

$productService = new ProductService();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');

switch ($method) {
    case 'GET':
        try {
            $products = $productService->listAvailableProducts();
            success_response(['products' => $products], 'Products retrieved successfully.');
        } catch (Throwable $e) {
            error_response('Unable to retrieve products at the moment.', 500);
        }
        break;

    default:
        header('Allow: GET');
        error_response('Method not allowed.', 405);
}
