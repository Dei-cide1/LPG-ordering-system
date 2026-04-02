<?php

declare(strict_types=1);

require_once __DIR__ . '/../../helpers/utils.php';
require_once __DIR__ . '/../../middleware/auth_jwt.php';
require_once __DIR__ . '/../../middleware/role_check.php';
require_once __DIR__ . '/../../middleware/validation.php';
require_once __DIR__ . '/../../services/AuthService.php';

require_method('POST');
$authUser = require_auth_or_guest();
enforce_roles((string) $authUser['role'], ['guest']);

$payload = get_json_input();
validate_required_fields($payload, ['reset_request_id', 'new_password']);

$resetRequestId = (int) $payload['reset_request_id'];
$newPassword = (string) $payload['new_password'];

if ($resetRequestId <= 0) {
    error_response('Invalid reset request id.', 422);
}

if (strlen($newPassword) < 8) {
    error_response('Password must be at least 8 characters.', 422);
}

$authService = new AuthService();

try {
    $authService->resetPasswordByRequest($resetRequestId, $newPassword);
    success_response([], 'Password reset completed.');
} catch (RuntimeException $e) {
    error_response($e->getMessage(), 422);
} catch (Throwable $e) {
    error_response('Unable to reset password at the moment.', 500);
}
