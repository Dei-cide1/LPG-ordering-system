<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../middleware/auth_jwt.php';
require_once __DIR__ . '/../middleware/role_check.php';
require_once __DIR__ . '/../middleware/validation.php';
require_once __DIR__ . '/../services/AuthService.php';

$action = $segments[1] ?? null;
if ($action === null) {
    error_response('Invalid auth route.', 404);
}

$authService = new AuthService();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');

switch ($action) {
    case 'login':
        if ($method !== 'POST') {
            header('Allow: POST');
            error_response('Method not allowed.', 405);
        }

        $authUser = require_auth_or_guest();
        enforce_roles((string) $authUser['role'], ['guest']);

        $payload = get_json_input();
        validate_required_fields($payload, ['email', 'password']);

        $email = sanitize_email_input($payload['email']);
        $password = (string) $payload['password'];
        validate_email_field($email);

        try {
            $result = $authService->login($email, $password);
            success_response($result, 'Login successful.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 401);
        } catch (Throwable $e) {
            error_response('Unable to login at the moment.', 500);
        }
        break;

    case 'register':
        if ($method !== 'POST') {
            header('Allow: POST');
            error_response('Method not allowed.', 405);
        }

        $authUser = require_auth_or_guest();
        enforce_roles((string) $authUser['role'], ['guest']);

        $payload = get_json_input();
        validate_required_fields($payload, ['name', 'email', 'password']);

        $name = sanitize_string($payload['name']);
        $email = sanitize_email_input($payload['email']);
        $password = (string) $payload['password'];
        $requestedRole = sanitize_string($payload['role'] ?? 'customer');
        $contactNumber = sanitize_nullable_string($payload['contact_number'] ?? null);

        validate_email_field($email);
        validate_allowed_value('role', $requestedRole, ['customer', 'staff', 'admin']);

        if (strlen($password) < 8) {
            error_response('Password must be at least 8 characters.', 422);
        }

        $role = $requestedRole === 'admin' ? 'customer' : $requestedRole;

        try {
            $result = $authService->register([
                'name' => $name,
                'email' => $email,
                'password' => $password,
                'role' => $role,
                'contact_number' => $contactNumber,
            ]);

            success_response($result, 'Registration successful.', 201);
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 409);
        } catch (Throwable $e) {
            error_response('Unable to register at the moment.', 500);
        }
        break;

    case 'forgot_password':
        if ($method !== 'POST') {
            header('Allow: POST');
            error_response('Method not allowed.', 405);
        }

        $authUser = require_auth_or_guest();
        enforce_roles((string) $authUser['role'], ['guest']);

        $payload = get_json_input();
        validate_required_fields($payload, ['email']);

        $email = sanitize_email_input($payload['email']);
        validate_email_field($email);

        $resetId = $authService->requestPasswordResetByEmail($email);
        if ($resetId === null) {
            success_response([], 'If this email exists, a password reset request has been created.');
        }

        success_response(['reset_request_id' => $resetId], 'Password reset request submitted.');
        break;

    case 'reset_password':
        if ($method !== 'POST') {
            header('Allow: POST');
            error_response('Method not allowed.', 405);
        }

        $authUser = require_auth_or_guest();
        enforce_roles((string) $authUser['role'], ['guest']);

        $payload = get_json_input();
        validate_required_fields($payload, ['reset_request_id', 'new_password']);

        $resetRequestId = sanitize_int_input($payload['reset_request_id']);
        $newPassword = (string) $payload['new_password'];

        if ($resetRequestId <= 0) {
            error_response('Invalid reset request id.', 422);
        }

        if (strlen($newPassword) < 8) {
            error_response('Password must be at least 8 characters.', 422);
        }

        try {
            $authService->resetPasswordByRequest($resetRequestId, $newPassword);
            success_response([], 'Password reset completed.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to reset password at the moment.', 500);
        }
        break;

    case 'logout':
        if ($method !== 'POST') {
            header('Allow: POST');
            error_response('Method not allowed.', 405);
        }

        $user = require_auth();
        enforce_roles((string) $user['role'], ['customer', 'staff', 'admin']);

        try {
            $authService->logoutAllSessions((int) $user['id']);
            success_response([], 'Logged out successfully from all sessions.');
        } catch (Throwable $e) {
            error_response('Unable to logout at the moment.', 500);
        }
        break;

    case 'me':
        if ($method !== 'GET') {
            header('Allow: GET');
            error_response('Method not allowed.', 405);
        }

        $user = require_auth();
        enforce_roles((string) $user['role'], ['customer', 'staff', 'admin']);
        success_response(['user' => $user], 'Authenticated user retrieved successfully.');
        break;

    default:
        error_response('Invalid auth route.', 404);
}
