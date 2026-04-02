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
        $roleFilter = isset($_GET['role']) ? sanitize_string($_GET['role']) : null;
        if ($roleFilter !== null && $roleFilter !== '') {
            validate_allowed_value('role', $roleFilter, ['customer', 'staff', 'admin']);
        }

        try {
            $users = $adminService->listUsers($roleFilter);
            success_response(['users' => $users], 'Users retrieved successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to retrieve users at the moment.', 500);
        }
        break;

    case 'PATCH':
        $payload = get_json_input();
        validate_required_fields($payload, ['user_id', 'status']);

        $userId = sanitize_int_input($payload['user_id']);
        if ($userId <= 0) {
            error_response('Invalid user id.', 422);
        }

        $status = sanitize_string($payload['status']);
        validate_allowed_value('status', $status, ['active', 'inactive']);

        try {
            $user = $adminService->updateUserStatus($adminId, $userId, $status);
            success_response(['user' => $user], 'User status updated successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to update user status at the moment.', 500);
        }
        break;

    default:
        header('Allow: GET, PATCH');
        error_response('Method not allowed.', 405);
}
