<?php

declare(strict_types=1);

require_once __DIR__ . '/../../helpers/utils.php';
require_once __DIR__ . '/../../middleware/auth_jwt.php';
require_once __DIR__ . '/../../middleware/role_check.php';
require_once __DIR__ . '/../../middleware/validation.php';
require_once __DIR__ . '/../../services/OrderService.php';

require_method('POST');

$authUser = require_auth();
enforce_roles((string) $authUser['role'], ['customer']);
$payload = get_json_input();
validate_required_fields($payload, ['address_id', 'time_slot']);

$addressId = (int) $payload['address_id'];
$timeSlot = (string) $payload['time_slot'];

if ($addressId <= 0) {
    error_response('Invalid address id.', 422);
}

$orderService = new OrderService();

try {
    $result = $orderService->createOrderFromCart((int) $authUser['id'], $addressId, $timeSlot);
    success_response($result, 'Order created successfully from cart.', 201);
} catch (RuntimeException $e) {
    error_response($e->getMessage(), 422);
} catch (Throwable $e) {
    error_response('Unable to create order at the moment.', 500);
}
