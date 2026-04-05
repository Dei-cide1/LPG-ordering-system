<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../middleware/auth_jwt.php';
require_once __DIR__ . '/../middleware/role_check.php';
require_once __DIR__ . '/../middleware/validation.php';
require_once __DIR__ . '/../services/ProductService.php';
require_once __DIR__ . '/../services/OrderService.php';
require_once __DIR__ . '/../services/CartService.php';
require_once __DIR__ . '/../services/AddressService.php';
require_once __DIR__ . '/../services/RewardService.php';

$action = $segments[1] ?? null;
if ($action === null) {
    error_response('Invalid customer route.', 404);
}

$authUser = require_auth();
enforce_roles((string) $authUser['role'], ['customer']);
$customerId = (int) $authUser['id'];
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');

switch ($action) {
    case 'products':
        if ($method !== 'GET') {
            header('Allow: GET');
            error_response('Method not allowed.', 405);
        }

        $productService = new ProductService();

        try {
            $products = $productService->listAvailableProducts();
            success_response(['products' => $products], 'Products retrieved successfully.');
        } catch (Throwable $e) {
            error_response('Unable to retrieve products at the moment.', 500);
        }
        break;

    case 'orders':
        $orderService = new OrderService();

        switch ($method) {
            case 'GET':
                try {
                    $orders = $orderService->getCustomerOrders($customerId);
                    success_response(['orders' => $orders], 'Orders retrieved successfully.');
                } catch (Throwable $e) {
                    error_response('Unable to retrieve orders at the moment.', 500);
                }
                break;

            case 'POST':
                $payload = get_json_input();
                validate_required_fields($payload, ['address_id', 'time_slot']);

                $addressId = sanitize_int_input($payload['address_id']);
                $timeSlot = sanitize_string($payload['time_slot']);

                if ($addressId <= 0) {
                    error_response('Invalid address id.', 422);
                }

                validate_allowed_value('time_slot', $timeSlot, ['Morning', 'Afternoon', 'Evening']);

                try {
                    $result = $orderService->createOrderFromCart($customerId, $addressId, $timeSlot);
                    success_response($result, 'Order created successfully from cart.', 201);
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to create order at the moment.', 500);
                }
                break;

            default:
                header('Allow: GET, POST');
                error_response('Method not allowed.', 405);
        }
        break;

    case 'cart':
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
        break;

    case 'addresses':
        $addressService = new AddressService();

        switch ($method) {
            case 'GET':
                try {
                    $addresses = $addressService->listByCustomer($customerId);
                    success_response(['addresses' => $addresses], 'Addresses retrieved successfully.');
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to retrieve addresses at the moment.', 500);
                }
                break;

            case 'POST':
                $payload = get_json_input();
                validate_required_fields($payload, ['label', 'house_street', 'barangay_id', 'city']);

                $payload['label'] = sanitize_string($payload['label']);
                $payload['house_street'] = sanitize_string($payload['house_street']);
                $payload['barangay_id'] = sanitize_int_input($payload['barangay_id']);
                $payload['city'] = sanitize_string($payload['city']);
                $payload['is_default'] = sanitize_bool_input($payload['is_default'] ?? false);

                if ($payload['barangay_id'] <= 0) {
                    error_response('Invalid barangay id.', 422);
                }

                try {
                    $address = $addressService->create($customerId, $payload);
                    success_response(['address' => $address], 'Address created successfully.', 201);
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to create address at the moment.', 500);
                }
                break;

            case 'PUT':
                $payload = get_json_input();
                validate_required_fields($payload, ['address_id', 'label', 'house_street', 'barangay_id', 'city']);

                $addressId = sanitize_int_input($payload['address_id']);
                if ($addressId <= 0) {
                    error_response('Invalid address id.', 422);
                }

                $payload['label'] = sanitize_string($payload['label']);
                $payload['house_street'] = sanitize_string($payload['house_street']);
                $payload['barangay_id'] = sanitize_int_input($payload['barangay_id']);
                $payload['city'] = sanitize_string($payload['city']);
                $payload['is_default'] = sanitize_bool_input($payload['is_default'] ?? false);

                if ($payload['barangay_id'] <= 0) {
                    error_response('Invalid barangay id.', 422);
                }

                try {
                    $address = $addressService->update($customerId, $addressId, $payload);
                    success_response(['address' => $address], 'Address updated successfully.');
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to update address at the moment.', 500);
                }
                break;

            case 'PATCH':
                $payload = get_json_input();
                validate_required_fields($payload, ['address_id']);

                $addressId = sanitize_int_input($payload['address_id']);
                if ($addressId <= 0) {
                    error_response('Invalid address id.', 422);
                }

                try {
                    $addressService->setDefault($customerId, $addressId);
                    success_response([], 'Default address updated successfully.');
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to update default address at the moment.', 500);
                }
                break;

            case 'DELETE':
                $payload = get_json_input();
                $addressCandidate = $payload['address_id'] ?? ($_GET['address_id'] ?? null);

                if ($addressCandidate === null) {
                    error_response('Missing required fields.', 422, ['missing' => ['address_id']]);
                }

                $addressId = sanitize_int_input($addressCandidate);
                if ($addressId <= 0) {
                    error_response('Invalid address id.', 422);
                }

                try {
                    $addressService->delete($customerId, $addressId);
                    success_response([], 'Address deleted successfully.');
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to delete address at the moment.', 500);
                }
                break;

            default:
                header('Allow: GET, POST, PUT, PATCH, DELETE');
                error_response('Method not allowed.', 405);
        }
        break;

    case 'rewards':
        if ($method !== 'GET') {
            header('Allow: GET');
            error_response('Method not allowed.', 405);
        }

        $rewardService = new RewardService();
        $subAction = $segments[2] ?? null;

        try {
            if ($subAction === null || $subAction === '') {
                $history = $rewardService->getRewardHistory($customerId);
                success_response(['history' => $history], 'Reward history retrieved successfully.');
            }

            if ($subAction === 'progress') {
                $progress = $rewardService->getRewardProgress($customerId);
                success_response($progress, 'Reward progress retrieved successfully.');
            }

            error_response('Invalid rewards route.', 404);
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to retrieve rewards at the moment.', 500);
        }
        break;

    default:
        error_response('Invalid customer route.', 404);
}
