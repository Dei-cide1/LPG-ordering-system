<?php

declare(strict_types=1);

require_once __DIR__ . '/../../helpers/utils.php';
require_once __DIR__ . '/../../middleware/auth_jwt.php';
require_once __DIR__ . '/../../middleware/role_check.php';
require_once __DIR__ . '/../../middleware/validation.php';
require_once __DIR__ . '/../../services/StaffService.php';

$authUser = require_auth();
enforce_roles((string) $authUser['role'], ['staff']);

$staffService = new StaffService();
$staffId = (int) $authUser['id'];
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');

switch ($method) {
    case 'GET':
        try {
            $deliveries = $staffService->getAssignedDeliveries($staffId);
            success_response(['deliveries' => $deliveries], 'Assigned deliveries retrieved successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to retrieve deliveries at the moment.', 500);
        }
        break;

    case 'PATCH':
        $payload = get_json_input();
        validate_required_fields($payload, ['order_id', 'status']);

        $orderId = sanitize_int_input($payload['order_id']);
        if ($orderId <= 0) {
            error_response('Invalid order id.', 422);
        }

        $status = sanitize_string($payload['status']);
        validate_allowed_value('status', $status, ['Out for Delivery', 'Delivered']);
        $emptyReceived = array_key_exists('empty_received', $payload)
            ? sanitize_bool_input($payload['empty_received'])
            : null;

        try {
            $staffService->updateDeliveryStatus($staffId, $orderId, $status, $emptyReceived);
            success_response([], 'Delivery status updated successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to update delivery status at the moment.', 500);
        }
        break;

    default:
        header('Allow: GET, PATCH');
        error_response('Method not allowed.', 405);
}
