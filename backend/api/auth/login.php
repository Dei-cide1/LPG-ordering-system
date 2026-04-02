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
validate_required_fields($payload, ['email', 'password']);
validate_email_field((string) $payload['email']);

$authService = new AuthService();

try {
    $result = $authService->login(strtolower((string) $payload['email']), (string) $payload['password']);
    success_response($result, 'Login successful.');
} catch (RuntimeException $e) {
    error_response($e->getMessage(), 401);
} catch (Throwable $e) {
    error_response('Unable to login at the moment.', 500);
}
