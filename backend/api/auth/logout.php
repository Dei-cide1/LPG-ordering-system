<?php

declare(strict_types=1);

require_once __DIR__ . '/../../helpers/utils.php';
require_once __DIR__ . '/../../middleware/auth_jwt.php';
require_once __DIR__ . '/../../middleware/role_check.php';
require_once __DIR__ . '/../../services/AuthService.php';

require_method('POST');

$user = require_auth();
enforce_roles((string) $user['role'], ['customer', 'staff', 'admin']);
$authService = new AuthService();

try {
    $authService->logoutAllSessions((int) $user['id']);
    success_response([], 'Logged out successfully from all sessions.');
} catch (Throwable $e) {
    error_response('Unable to logout at the moment.', 500);
}
