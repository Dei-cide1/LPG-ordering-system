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
validate_required_fields($payload, ['email']);
validate_email_field((string) $payload['email']);

$authService = new AuthService();
$resetId = $authService->requestPasswordResetByEmail((string) $payload['email']);
if ($resetId === null) {
    success_response([], 'If this email exists, a password reset request has been created.');
}

success_response(['reset_request_id' => $resetId], 'Password reset request submitted.');
