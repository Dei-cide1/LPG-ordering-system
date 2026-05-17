<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../middleware/auth_jwt.php';
require_once __DIR__ . '/../middleware/validation.php';
require_once __DIR__ . '/../services/OrderService.php';
require_once __DIR__ . '/../services/StaffService.php';

$authUser = require_auth(['customer', 'staff', 'admin']);
$authRole = (string) $authUser['role'];
$customerId = $authRole === 'customer' ? (int) $authUser['id'] : 0;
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

if (!function_exists('reject_unsupported_order_fields')) {
    function reject_unsupported_order_fields(array $payload, array $allowedFields): void
    {
        $allowed = array_flip($allowedFields);

        foreach (array_keys($payload) as $field) {
            $field = (string) $field;
            if (!array_key_exists($field, $allowed)) {
                error_response('Unsupported request field: ' . $field, 422);
            }
        }
    }
}

switch ($method) {
    case 'GET':
        if ($authRole !== 'customer' && $nestedAction !== 'receipt') {
            error_response('Forbidden.', 403);
        }

        try {
            if ($subAction !== null && $subAction !== '') {
                $orderId = sanitize_int_input($subAction);
                if ($orderId <= 0) {
                    error_response('Invalid order id.', 422);
                }

                if ($nestedAction === 'receipt') {
                    $receipt = $orderService->getOrderReceipt($orderId);
                    $order = $receipt['order'];

                    if ($authRole === 'customer' && (int)$order['customer_id'] !== $customerId) {
                        error_response('Forbidden.', 403);
                    }

                    $transaction = $receipt['transaction'];
                    $items = $receipt['items'];

                    ob_start();
                    require __DIR__ . '/../views/receipt.php';
                    $html = ob_get_clean();

                    header('Content-Type: text/html; charset=UTF-8');
                    header('Cache-Control: no-store, no-cache, must-revalidate');
                    header('Pragma: no-cache');
                    echo $html;
                    exit;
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
        $redeemRewards = sanitize_bool_input($payload['redeem_rewards'] ?? false);

        try {
            if ($subAction !== null && $subAction !== '' && $nestedAction === 'return-cylinders') {
                if ($authRole !== 'staff') {
                    error_response('Forbidden.', 403);
                }

                error_response('Cylinder returns must be submitted with delivery completion.', 400);
            }

            if ($authRole !== 'customer') {
                error_response('Forbidden.', 403);
            }

            if ($subAction !== null && $subAction !== '' && $nestedAction === 'cancel') {
                reject_unsupported_order_fields($payload, []);

                $orderId = sanitize_int_input($subAction);
                if ($orderId <= 0) {
                    error_response('Invalid order id.', 422);
                }

                $orderService->getCustomerOrderDetails($customerId, $orderId);
                $orderService->cancelOrder($orderId, $customerId);
                success_response([], 'Order cancelled successfully.');
            }

            if ($subAction !== null && $subAction !== '' && $nestedAction === 'confirm') {
                reject_unsupported_order_fields($payload, []);

                $orderId = sanitize_int_input($subAction);
                if ($orderId <= 0) {
                    error_response('Invalid order id.', 422);
                }

                $orderService->confirmDelivery($customerId, $orderId);
                success_response([], 'Delivery confirmed successfully.');
            }
            if ($subAction !== null && $subAction !== '' && $nestedAction === 'reorder') {
                reject_unsupported_order_fields($payload, ['delivery_date', 'time_slot', 'address_id']);

                $orderId = sanitize_int_input($subAction);
                if ($orderId <= 0) {
                    error_response('Invalid order id.', 422);
                }

                validate_required_fields($payload, ['delivery_date', 'time_slot']);

                $deliveryDate = sanitize_string($payload['delivery_date']);
                $timeSlot = sanitize_string($payload['time_slot']);
                $addressId = array_key_exists('address_id', $payload)
                    ? sanitize_int_input($payload['address_id'])
                    : null;

                if ($addressId !== null && $addressId <= 0) {
                    error_response('Invalid address id.', 422);
                }

                $result = $orderService->createFromReorder($orderId, $customerId, $deliveryDate, $timeSlot, $addressId);
                success_response([
                    'order_id' => $result['order_id'],
                    'order_number' => $result['order_number'] ?? null,
                    'status' => 'Pending',
                ], 'Order reordered successfully.', 201);
            }

            if ($subAction === 'buy-now') {
                reject_unsupported_order_fields($payload, [
                    'product_id',
                    'quantity',
                    'purchase_type',
                    'address_id',
                    'delivery_date',
                    'time_slot',
                    'payment_method',
                    'redeem_rewards',
                ]);

                validate_required_fields($payload, ['product_id', 'quantity', 'address_id', 'delivery_date', 'time_slot', 'purchase_type']);

                $productId = sanitize_int_input($payload['product_id']);
                $quantity = sanitize_int_input($payload['quantity']);
                $addressId = sanitize_int_input($payload['address_id']);
                $deliveryDate = sanitize_string($payload['delivery_date']);
                $timeSlot = sanitize_string($payload['time_slot']);
                $purchaseType = sanitize_string($payload['purchase_type']);
                $paymentMethod = sanitize_string($payload['payment_method'] ?? 'COD');

                if ($productId <= 0 || $quantity <= 0 || $addressId <= 0) {
                    error_response('Invalid product, quantity, or address.', 422);
                }

                validate_allowed_value('payment_method', $paymentMethod, ['COD', 'Cash on Delivery']);

                $result = $orderService->createBuyNowOrder(
                    $customerId,
                    $addressId,
                    $deliveryDate,
                    $timeSlot,
                    $productId,
                    $quantity,
                    $purchaseType,
                    $paymentMethod,
                    $redeemRewards
                );

                success_response($result, 'Buy now order created successfully.', 201);
            }

            if ($subAction === 'checkout') {
                reject_unsupported_order_fields($payload, [
                    'address_id',
                    'delivery_date',
                    'time_slot',
                    'selected_cart_item_ids',
                    'selected_product_ids',
                    'redeem_rewards',
                ]);

                validate_required_fields($payload, ['address_id', 'delivery_date', 'time_slot']);

                $addressId = sanitize_int_input($payload['address_id']);
                $deliveryDate = sanitize_string($payload['delivery_date']);
                $timeSlot = sanitize_string($payload['time_slot']);
                $selectedCartItemIds = [];

                $selectedIdPayload = $payload['selected_cart_item_ids'] ?? $payload['selected_product_ids'] ?? null;
                if (!is_array($selectedIdPayload)) {
                    error_response('selected_cart_item_ids must be an array.', 422);
                }

                foreach ($selectedIdPayload as $cartItemIdValue) {
                    $cartItemId = sanitize_int_input($cartItemIdValue);
                    if ($cartItemId <= 0) {
                        error_response('selected_cart_item_ids must contain positive integers only.', 422);
                    }

                    $selectedCartItemIds[] = $cartItemId;
                }

                if ($selectedCartItemIds === []) {
                    error_response('Select at least one cart item for checkout.', 422);
                }

                if ($addressId <= 0) {
                    error_response('Invalid address id.', 422);
                }

                $result = $orderService->createOrderFromCart(
                    $customerId,
                    $addressId,
                    $deliveryDate,
                    $timeSlot,
                    $selectedCartItemIds,
                    $redeemRewards
                );
                success_response($result, 'Order created successfully from cart.', 201);
            }

            error_response('Invalid orders route.', 404);
        } catch (DomainException $e) {
            error_response($e->getMessage(), 400);
        } catch (InvalidArgumentException $e) {
            error_response($e->getMessage(), 422);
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
