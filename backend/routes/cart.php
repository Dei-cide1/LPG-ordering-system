<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../middleware/auth_jwt.php';
require_once __DIR__ . '/../middleware/validation.php';
require_once __DIR__ . '/../services/CartService.php';

$authUser = require_auth(['customer']);
$customerId = (int) $authUser['id'];
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');
$cartService = new CartService();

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
        validate_required_fields($payload, ['product_id', 'quantity', 'purchase_type']);

        $productId = sanitize_int_input($payload['product_id']);
        $quantity = sanitize_int_input($payload['quantity']);
        $purchaseType = sanitize_string($payload['purchase_type']);

        if ($productId <= 0 || $quantity <= 0) {
            error_response('Invalid product id or quantity.', 422);
        }

        try {
            $cart = $cartService->addItem($customerId, $productId, $quantity, $purchaseType);
            success_response($cart, 'Item added to cart successfully.', 201);
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to add item to cart at the moment.', 500);
        }
        break;

    case 'PUT':
    case 'PATCH':
        $payload = get_json_input();
        validate_required_fields($payload, ['quantity', 'purchase_type']);

        $productId = array_key_exists('product_id', $payload) ? sanitize_int_input($payload['product_id']) : 0;
        $cartItemId = array_key_exists('cart_item_id', $payload) ? sanitize_int_input($payload['cart_item_id']) : 0;
        $quantity = sanitize_int_input($payload['quantity']);
        $purchaseType = sanitize_string($payload['purchase_type']);

        if (($productId <= 0 && $cartItemId <= 0) || $quantity <= 0) {
            error_response('Invalid cart item, product id, or quantity.', 422);
        }

        try {
            $cart = $cartService->updateQuantity($customerId, $productId, $quantity, $purchaseType, $cartItemId);
            success_response($cart, 'Cart item updated successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to update cart item at the moment.', 500);
        }
        break;

    case 'DELETE':
        $payload = get_json_input();
        $cartItemCandidate = $payload['cart_item_id'] ?? ($_GET['cart_item_id'] ?? null);
        $productCandidate = $payload['product_id'] ?? ($_GET['product_id'] ?? null);
        $purchaseType = array_key_exists('purchase_type', $payload)
            ? sanitize_string($payload['purchase_type'])
            : sanitize_nullable_string($_GET['purchase_type'] ?? null);

        if ($cartItemCandidate === null && $productCandidate === null) {
            error_response('Missing required fields.', 422, ['missing' => ['cart_item_id or product_id']]);
        }

        $productId = $productCandidate !== null ? sanitize_int_input($productCandidate) : 0;
        $cartItemId = $cartItemCandidate !== null ? sanitize_int_input($cartItemCandidate) : 0;
        if ($cartItemId <= 0 && $productId <= 0) {
            error_response('Invalid cart item id or product id.', 422);
        }

        try {
            $cart = $cartService->removeItem($customerId, $productId, $purchaseType, $cartItemId);
            success_response($cart, 'Cart item removed successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to remove cart item at the moment.', 500);
        }
        break;

    default:
        header('Allow: GET, POST, PUT, PATCH, DELETE');
        error_response('Method not allowed.', 405);
}
