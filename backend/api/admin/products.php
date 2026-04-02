<?php

declare(strict_types=1);

require_once __DIR__ . '/../../helpers/utils.php';
require_once __DIR__ . '/../../middleware/auth_jwt.php';
require_once __DIR__ . '/../../middleware/role_check.php';
require_once __DIR__ . '/../../middleware/validation.php';
require_once __DIR__ . '/../../services/AdminService.php';

$authUser = require_auth();
enforce_roles((string) $authUser['role'], ['admin']);

$adminService = new AdminService();
$adminId = (int) $authUser['id'];
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');

switch ($method) {
    case 'GET':
        try {
            $products = $adminService->listProducts();
            success_response(['products' => $products], 'Products retrieved successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to retrieve products at the moment.', 500);
        }
        break;

    case 'POST':
        $payload = get_json_input();
        validate_required_fields($payload, ['name', 'price_with_return', 'price_without_return']);

        $payload['name'] = sanitize_string($payload['name']);
        $payload['description'] = sanitize_nullable_string($payload['description'] ?? null);
        $payload['size'] = sanitize_nullable_string($payload['size'] ?? null);
        $payload['price_with_return'] = (float) $payload['price_with_return'];
        $payload['price_without_return'] = (float) $payload['price_without_return'];
        $payload['stock_quantity'] = sanitize_int_input($payload['stock_quantity'] ?? 0);
        $payload['status'] = isset($payload['status']) ? sanitize_string($payload['status']) : 'available';
        $payload['image'] = sanitize_nullable_string($payload['image'] ?? null);

        if ($payload['price_with_return'] < 0 || $payload['price_without_return'] < 0) {
            error_response('Product prices cannot be negative.', 422);
        }

        validate_allowed_value('status', $payload['status'], ['available', 'unavailable']);

        try {
            $product = $adminService->createProduct($adminId, $payload);
            success_response(['product' => $product], 'Product created successfully.', 201);
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to create product at the moment.', 500);
        }
        break;

    case 'PATCH':
        $payload = get_json_input();
        validate_required_fields($payload, ['action', 'product_id']);

        $action = sanitize_string($payload['action']);
        $productId = sanitize_int_input($payload['product_id']);

        if ($productId <= 0) {
            error_response('Invalid product id.', 422);
        }

        try {
            if ($action === 'stock') {
                validate_required_fields($payload, ['stock_quantity']);
                $stockQuantity = sanitize_int_input($payload['stock_quantity']);

                if ($stockQuantity < 0) {
                    error_response('Stock quantity cannot be negative.', 422);
                }

                $product = $adminService->updateProductStock($adminId, $productId, $stockQuantity);
                success_response(['product' => $product], 'Product stock updated successfully.');
            }

            if ($action === 'status') {
                validate_required_fields($payload, ['status']);
                $status = sanitize_string($payload['status']);
                validate_allowed_value('status', $status, ['available', 'unavailable']);

                $product = $adminService->updateProductStatus($adminId, $productId, $status);
                success_response(['product' => $product], 'Product status updated successfully.');
            }

            error_response('Invalid action. Allowed: stock, status.', 422);
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to update product at the moment.', 500);
        }
        break;

    default:
        header('Allow: GET, POST, PATCH');
        error_response('Method not allowed.', 405);
}
