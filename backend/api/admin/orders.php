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
            $orders = $adminService->listOrders();
            success_response(['orders' => $orders], 'Orders retrieved successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to retrieve orders at the moment.', 500);
        }
        break;

    case 'PATCH':
        $payload = get_json_input();
        validate_required_fields($payload, ['action', 'order_id']);

        $action = sanitize_string($payload['action']);
        validate_allowed_value('action', $action, ['assign']);

        $orderId = sanitize_int_input($payload['order_id']);
        if ($orderId <= 0) {
            error_response('Invalid order id.', 422);
        }

        validate_required_fields($payload, ['staff_id']);
        $staffId = sanitize_int_input($payload['staff_id']);
        if ($staffId <= 0) {
            error_response('Invalid staff id.', 422);
        }

        $notes = sanitize_nullable_string($payload['notes'] ?? null);

        try {
            $adminService->assignOrderToStaff($adminId, $orderId, $staffId, $notes);
            success_response([], 'Order assigned successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to update order at the moment.', 500);
        }
        break;

    default:
        header('Allow: GET, PATCH');
        error_response('Method not allowed.', 405);
}
