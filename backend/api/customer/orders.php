<?php

declare(strict_types=1);

require_once __DIR__ . '/../../helpers/utils.php';
require_once __DIR__ . '/../../middleware/auth_jwt.php';
require_once __DIR__ . '/../../middleware/role_check.php';
require_once __DIR__ . '/../../middleware/validation.php';
require_once __DIR__ . '/../../services/OrderService.php';

$authUser = require_auth();
enforce_roles((string) $authUser['role'], ['customer']);

$orderService = new OrderService();
$customerId = (int) $authUser['id'];
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');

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
        if ($addressId <= 0) {
            error_response('Invalid address id.', 422);
        }

        $timeSlot = sanitize_string($payload['time_slot']);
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
