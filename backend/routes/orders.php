<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../middleware/auth_jwt.php';
require_once __DIR__ . '/../middleware/validation.php';
require_once __DIR__ . '/../services/OrderService.php';

$authUser = require_auth(['customer']);
$customerId = (int) $authUser['id'];
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');
$orderService = new OrderService();
$subAction = $segments[1] ?? null;
$nestedAction = $segments[2] ?? null;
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

switch ($method) {
    case 'GET':
        try {
            if ($subAction !== null && $subAction !== '') {
                $orderId = sanitize_int_input($subAction);
                if ($orderId <= 0) {
                    error_response('Invalid order id.', 422);
                }

                $order = $orderService->getCustomerOrderDetails($customerId, $orderId);
                success_response(['order' => $order], 'Order retrieved successfully.');
            }

            $orders = $orderService->getCustomerOrders($customerId, $limit, $offset);
            success_response(['orders' => $orders], 'Orders retrieved successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to retrieve orders at the moment.', 500);
        }
        break;

    case 'POST':
        $payload = get_json_input();

        try {
            if ($subAction !== null && $subAction !== '' && $nestedAction === 'cancel') {
                $orderId = sanitize_int_input($subAction);
                if ($orderId <= 0) {
                    error_response('Invalid order id.', 422);
                }

                $orderService->getCustomerOrderDetails($customerId, $orderId);
                $orderService->cancelOrder($orderId, $customerId);
                success_response([], 'Order cancelled successfully.');
            }

            if ($subAction !== null && $subAction !== '' && $nestedAction === 'reorder') {
                $orderId = sanitize_int_input($subAction);
                if ($orderId <= 0) {
                    error_response('Invalid order id.', 422);
                }

                validate_required_fields($payload, ['time_slot']);

                $timeSlot = sanitize_string($payload['time_slot']);
                $addressId = array_key_exists('address_id', $payload)
                    ? sanitize_int_input($payload['address_id'])
                    : null;

                validate_allowed_value('time_slot', $timeSlot, ['Morning', 'Afternoon', 'Evening']);

                if ($addressId !== null && $addressId <= 0) {
                    error_response('Invalid address id.', 422);
                }

                $result = $orderService->createFromReorder($orderId, $customerId, $timeSlot, $addressId);
                success_response([
                    'order_id' => $result['order_id'],
                    'status' => 'Pending',
                ], 'Order reordered successfully.', 201);
            }

            if ($subAction === 'buy-now') {
                validate_required_fields($payload, ['product_id', 'quantity', 'address_id', 'time_slot']);

                $productId = sanitize_int_input($payload['product_id']);
                $quantity = sanitize_int_input($payload['quantity']);
                $addressId = sanitize_int_input($payload['address_id']);
                $timeSlot = sanitize_string($payload['time_slot']);
                $returnEmpty = sanitize_bool_input($payload['return_empty'] ?? false);
                $paymentMethod = sanitize_string($payload['payment_method'] ?? 'COD');

                if ($productId <= 0 || $quantity <= 0 || $addressId <= 0) {
                    error_response('Invalid product, quantity, or address.', 422);
                }

                validate_allowed_value('time_slot', $timeSlot, ['Morning', 'Afternoon', 'Evening']);
                validate_allowed_value('payment_method', $paymentMethod, ['COD', 'Cash on Delivery']);

                $result = $orderService->createBuyNowOrder(
                    $customerId,
                    $addressId,
                    $timeSlot,
                    $productId,
                    $quantity,
                    $returnEmpty,
                    $paymentMethod
                );

                success_response($result, 'Buy now order created successfully.', 201);
            }

            if ($subAction === 'checkout') {
                validate_required_fields($payload, ['address_id', 'time_slot']);

                $addressId = sanitize_int_input($payload['address_id']);
                $timeSlot = sanitize_string($payload['time_slot']);
                $selectedProductIds = [];

                if (array_key_exists('selected_product_ids', $payload)) {
                    if (!is_array($payload['selected_product_ids'])) {
                        error_response('selected_product_ids must be an array.', 422);
                    }

                    foreach ($payload['selected_product_ids'] as $productIdValue) {
                        $productId = sanitize_int_input($productIdValue);
                        if ($productId <= 0) {
                            error_response('selected_product_ids must contain positive integers only.', 422);
                        }

                        $selectedProductIds[] = $productId;
                    }
                }

                if ($addressId <= 0) {
                    error_response('Invalid address id.', 422);
                }

                validate_allowed_value('time_slot', $timeSlot, ['Morning', 'Afternoon', 'Evening']);

                $result = $orderService->createOrderFromCart($customerId, $addressId, $timeSlot, $selectedProductIds);
                success_response($result, 'Order created successfully from cart.', 201);
            }

            error_response('Invalid orders route.', 404);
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
