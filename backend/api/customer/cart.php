<?php

declare(strict_types=1);

require_once __DIR__ . '/../../helpers/utils.php';
require_once __DIR__ . '/../../middleware/auth_jwt.php';
require_once __DIR__ . '/../../middleware/role_check.php';
require_once __DIR__ . '/../../middleware/validation.php';
require_once __DIR__ . '/../../services/CartService.php';

$authUser = require_auth();
enforce_roles((string) $authUser['role'], ['customer']);

$customerId = (int) $authUser['id'];
$cartService = new CartService();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');

switch ($method) {
    case 'GET':
        try {
            $cart = $cartService->computeCartTotal($customerId);
            success_response($cart, 'Cart retrieved successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to retrieve cart at the moment.', 500);
        }
        break;

    case 'POST':
        $payload = get_json_input();
        validate_required_fields($payload, ['product_id', 'quantity']);

        $productId = sanitize_int_input($payload['product_id']);
        $quantity = sanitize_int_input($payload['quantity']);
        $returnEmpty = sanitize_bool_input($payload['return_empty'] ?? false);

        if ($productId <= 0 || $quantity <= 0) {
            error_response('Invalid product id or quantity.', 422);
        }

        try {
            $cart = $cartService->addItem($customerId, $productId, $quantity, $returnEmpty);
            success_response($cart, 'Item added to cart successfully.', 201);
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to add item to cart at the moment.', 500);
        }
        break;

    case 'PATCH':
        $payload = get_json_input();
        validate_required_fields($payload, ['product_id', 'quantity']);

        $productId = sanitize_int_input($payload['product_id']);
        $quantity = sanitize_int_input($payload['quantity']);
        $returnEmpty = sanitize_bool_input($payload['return_empty'] ?? false);

        if ($productId <= 0 || $quantity <= 0) {
            error_response('Invalid product id or quantity.', 422);
        }

        try {
            $cart = $cartService->updateQuantity($customerId, $productId, $quantity, $returnEmpty);
            success_response($cart, 'Cart item updated successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to update cart item at the moment.', 500);
        }
        break;

    case 'DELETE':
        $payload = get_json_input();
        $productCandidate = $payload['product_id'] ?? ($_GET['product_id'] ?? null);

        if ($productCandidate === null) {
            error_response('Missing required fields.', 422, ['missing' => ['product_id']]);
        }

        $productId = sanitize_int_input($productCandidate);
        if ($productId <= 0) {
            error_response('Invalid product id.', 422);
        }

        try {
            $cart = $cartService->removeItem($customerId, $productId);
            success_response($cart, 'Cart item removed successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to remove cart item at the moment.', 500);
        }
        break;

    default:
        header('Allow: GET, POST, PATCH, DELETE');
        error_response('Method not allowed.', 405);
}
