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
            $staff = $adminService->listStaff();
            success_response(['staff' => $staff], 'Staff retrieved successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to retrieve staff at the moment.', 500);
        }
        break;

    case 'PATCH':
        $payload = get_json_input();
        validate_required_fields($payload, ['staff_id', 'availability']);

        $staffId = sanitize_int_input($payload['staff_id']);
        if ($staffId <= 0) {
            error_response('Invalid staff id.', 422);
        }

        $availability = sanitize_string($payload['availability']);
        validate_allowed_value('availability', $availability, ['Available', 'Unavailable']);

        try {
            $staff = $adminService->updateStaffAvailability($adminId, $staffId, $availability);
            success_response(['staff' => $staff], 'Staff availability updated successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to update staff availability at the moment.', 500);
        }
        break;

    default:
        header('Allow: GET, PATCH');
        error_response('Method not allowed.', 405);
}
