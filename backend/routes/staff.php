<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../middleware/auth_jwt.php';
require_once __DIR__ . '/../middleware/role_check.php';
require_once __DIR__ . '/../middleware/validation.php';
require_once __DIR__ . '/../services/StaffService.php';

$action = $segments[1] ?? null;
if ($action === null) {
    error_response('Invalid staff route.', 404);
}

$authUser = require_auth();
enforce_roles((string) $authUser['role'], ['staff']);

$staffService = new StaffService();
$staffId = (int) $authUser['id'];
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');

$page = isset($_GET['page']) ? sanitize_int_input($_GET['page']) : null;
$perPage = isset($_GET['per_page']) ? sanitize_int_input($_GET['per_page']) : null;
$statusFilter = isset($_GET['status']) ? sanitize_string($_GET['status']) : null;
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

switch ($action) {
    case 'start':
        if ($method !== 'POST') {
            header('Allow: POST');
            error_response('Method not allowed.', 405);
        }

        $payload = get_json_input();
        validate_required_fields($payload, ['order_id']);

        $orderId = sanitize_int_input($payload['order_id']);
        if ($orderId <= 0) {
            error_response('Invalid order id.', 422);
        }

        try {
            $staffService->startDelivery($staffId, $orderId);
            success_response([], 'Delivery started successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to start delivery at the moment.', 500);
        }
        break;

    case 'complete':
        if ($method !== 'POST') {
            header('Allow: POST');
            error_response('Method not allowed.', 405);
        }

        $payload = get_json_input();
        validate_required_fields($payload, ['order_id']);

        $orderId = sanitize_int_input($payload['order_id']);
        if ($orderId <= 0) {
            error_response('Invalid order id.', 422);
        }

        // actual_empty_qty is optional.
        // Omitting it = full return assumed = no additional charge (backward compatible).
        // -1 is the sentinel value that DeliveryService interprets as "not supplied".
        $actualEmptyQty = -1;
        if (array_key_exists('actual_empty_qty', $payload)) {
            $actualEmptyQty = sanitize_int_input($payload['actual_empty_qty']);
            if ($actualEmptyQty < 0) {
                error_response('actual_empty_qty must be 0 or greater.', 422);
            }
        }

        try {
            $staffService->completeDelivery($staffId, $orderId, $actualEmptyQty);
            success_response([], 'Delivery completed successfully.');
        } catch (InvalidArgumentException $e) {
            error_response($e->getMessage(), 422);
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to complete delivery at the moment.', 500);
        }
        break;

    case 'fail':
        if ($method !== 'POST') {
            header('Allow: POST');
            error_response('Method not allowed.', 405);
        }

        $payload = get_json_input();
        validate_required_fields($payload, ['order_id', 'failure_reason']);

        $orderId = sanitize_int_input($payload['order_id']);
        $failureReason = sanitize_string($payload['failure_reason']);
        $failureNotes = array_key_exists('failure_notes', $payload)
            ? sanitize_nullable_string($payload['failure_notes'])
            : null;

        if ($orderId <= 0) {
            error_response('Invalid order id.', 422);
        }

        validate_allowed_value('failure_reason', $failureReason, [
            'CUSTOMER_NOT_AVAILABLE',
            'CUSTOMER_REFUSED',
            'NO_EMPTY_TANK_FOR_EXCHANGE',
            'WRONG_ADDRESS',
            'OTHER',
        ]);

        if ($failureReason === 'OTHER' && ($failureNotes === null || $failureNotes === '')) {
            error_response('failure_notes is required when failure_reason is OTHER.', 422);
        }

        try {
            $staffService->failDelivery($staffId, $orderId, $failureReason, $failureNotes);
            success_response([], 'Delivery marked failed successfully.');
        } catch (InvalidArgumentException $e) {
            error_response($e->getMessage(), 422);
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to mark delivery failed at the moment.', 500);
        }
        break;

    case 'deliveries':
        switch ($method) {
            case 'GET':
                try {
                    $deliveries = $staffService->getAssignedDeliveries($staffId, $statusFilter, $limit, $offset);
                    success_response(['deliveries' => $deliveries], 'Assigned deliveries retrieved successfully.');
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to retrieve deliveries at the moment.', 500);
                }
                break;

            default:
                header('Allow: GET');
                error_response('Method not allowed.', 405);
        }
        break;

    case 'availability':
        switch ($method) {
            case 'GET':
                try {
                    $availability = $staffService->getAvailability($staffId);
                    success_response($availability, 'Availability retrieved successfully.');
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to retrieve availability at the moment.', 500);
                }
                break;

            case 'PATCH':
                $payload = get_json_input();
                $requestedAvailability = array_key_exists('availability', $payload)
                    ? sanitize_string($payload['availability'])
                    : null;

                if ($requestedAvailability !== null && $requestedAvailability !== '') {
                    validate_allowed_value('availability', $requestedAvailability, ['Available', 'Unavailable']);
                }

                try {
                    $availability = $staffService->toggleAvailability($staffId, $requestedAvailability);
                    success_response($availability, 'Availability updated successfully.');
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to update availability at the moment.', 500);
                }
                break;

            default:
                header('Allow: GET, PATCH');
                error_response('Method not allowed.', 405);
        }
        break;

    default:
        error_response('Invalid staff route.', 404);
}
