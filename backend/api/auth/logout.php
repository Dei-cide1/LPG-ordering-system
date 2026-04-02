<?php

declare(strict_types=1);

require_once __DIR__ . '/../../helpers/utils.php';
require_once __DIR__ . '/../../middleware/auth_jwt.php';
require_once __DIR__ . '/../../middleware/role_check.php';
require_once __DIR__ . '/../../middleware/validation.php';
require_once __DIR__ . '/../../services/AuthService.php';

$user = require_auth();
enforce_roles((string) $user['role'], ['customer', 'staff', 'admin']);

$authService = new AuthService();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');

switch ($method) {
    case 'POST':
        try {
            $authService->logoutAllSessions((int) $user['id']);
            success_response([], 'Logged out successfully from all sessions.');
        } catch (Throwable $e) {
            error_response('Unable to logout at the moment.', 500);
        }
        break;

    default:
        header('Allow: POST');
        error_response('Method not allowed.', 405);
}
