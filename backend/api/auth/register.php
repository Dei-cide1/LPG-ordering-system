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
validate_required_fields($payload, ['name', 'email', 'password']);
validate_email_field((string) $payload['email']);

$password = (string) $payload['password'];
if (strlen($password) < 8) {
    error_response('Password must be at least 8 characters.', 422);
}

$requestedRole = (string) ($payload['role'] ?? 'customer');
if (!in_array($requestedRole, ['customer', 'staff', 'admin'], true)) {
    error_response('Invalid role value.', 422);
}

$role = $requestedRole === 'admin' ? 'customer' : $requestedRole;

$authService = new AuthService();

try {
    $result = $authService->register([
        'name' => (string) $payload['name'],
        'email' => strtolower((string) $payload['email']),
        'password' => $password,
        'role' => $role,
        'contact_number' => isset($payload['contact_number']) ? (string) $payload['contact_number'] : null,
    ]);

    success_response($result, 'Registration successful.', 201);
} catch (RuntimeException $e) {
    error_response($e->getMessage(), 409);
} catch (Throwable $e) {
    error_response('Unable to register at the moment.', 500);
}
