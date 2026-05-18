<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../middleware/auth_jwt.php';
require_once __DIR__ . '/../middleware/role_check.php';
require_once __DIR__ . '/../middleware/validation.php';
require_once __DIR__ . '/../middleware/rate_limiter.php';
require_once __DIR__ . '/../services/AuthService.php';

$action = $segments[1] ?? null;
if ($action === null) {
    error_response('Invalid auth route.', 404);
}

$authService = new AuthService();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');

function auth_exception_status(Throwable $error, int $defaultStatus = 422): int
{
    $status = (int) $error->getCode();
    if (in_array($status, [401, 403, 409, 422, 429], true)) {
        return $status;
    }

    return $defaultStatus;
}

function auth_public_otp_message(): string
{
    return 'If the email is valid, an OTP has been sent.';
}

switch ($action) {
    case 'login':
        if ($method !== 'POST') {
            header('Allow: POST');
            error_response('Method not allowed.', 405);
        }

        // Rate limit: max 5 login attempts per 15 minutes per IP
        enforce_rate_limit('auth:login', 5, 900);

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

    case 'request-otp':
        if ($method !== 'POST') {
            header('Allow: POST');
            error_response('Method not allowed.', 405);
        }

        // Rate limit: max 5 OTP requests per 15 minutes per IP
        enforce_rate_limit('auth:request-otp', 5, 900);

        $authUser = require_auth_or_guest();
        enforce_roles((string) $authUser['role'], ['guest', 'admin']);

        $payload = get_json_input();
        validate_required_fields($payload, ['email']);

        $email = sanitize_email_input($payload['email']);
        validate_email_field($email);

        try {
            $authService->requestRegistrationOtp($email);
            success_response([], (string) $authUser['role'] === 'guest' ? auth_public_otp_message() : 'OTP sent successfully.');
        } catch (InvalidArgumentException $e) {
            error_response($e->getMessage(), auth_exception_status($e));
        } catch (RuntimeException $e) {
            // For both guest and admin callers, swallow 409 (email already has a pending OTP)
            // and return a neutral success so the flow is not blocked.
            if (auth_exception_status($e) === 409) {
                success_response([], (string) $authUser['role'] === 'guest' ? auth_public_otp_message() : 'OTP sent successfully.');
            }

            error_response($e->getMessage(), auth_exception_status($e));
        } catch (Throwable $e) {
            error_response('Unable to send OTP at the moment.', 500);
        }
        break;

    case 'register':
        if ($method !== 'POST') {
            header('Allow: POST');
            error_response('Method not allowed.', 405);
        }

        // Rate limit: max 10 registration attempts per 15 minutes per IP
        enforce_rate_limit('auth:register', 10, 900);

        $authUser = require_auth_or_guest();
        enforce_roles((string) $authUser['role'], ['guest', 'admin']);

        $payload = get_json_input();
        validate_required_fields($payload, ['email', 'password', 'otp_code', 'contact_number']);

        $name = sanitize_nullable_string($payload['name'] ?? null);
        $firstName = sanitize_nullable_string($payload['first_name'] ?? null);
        $middleName = sanitize_nullable_string($payload['middle_name'] ?? null);
        $lastName = sanitize_nullable_string($payload['last_name'] ?? null);
        if (($name === null || $name === '') && (($firstName === null || $firstName === '') || ($lastName === null || $lastName === ''))) {
            error_response('Name is required.', 422);
        }

        $email = sanitize_email_input($payload['email']);
        $password = (string) $payload['password'];
        $otpCode = sanitize_string($payload['otp_code']);
        $contactNumber = sanitize_nullable_string($payload['contact_number'] ?? null);

        validate_email_field($email);

        try {
            $result = $authService->register([
                'name' => $name,
                'first_name' => $firstName,
                'middle_name' => $middleName,
                'last_name' => $lastName,
                'email' => $email,
                'password' => $password,
                'otp_code' => $otpCode,
                'role' => sanitize_string($payload['role'] ?? 'customer'),
                'contact_number' => $contactNumber,
            ], $authUser);

            success_response(
                $result,
                (string) $authUser['role'] === 'admin' ? 'Rider created successfully.' : 'Registration successful.',
                201
            );
        } catch (InvalidArgumentException $e) {
            error_response($e->getMessage(), auth_exception_status($e));
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), auth_exception_status($e), []);
        } catch (Throwable $e) {
            error_response('Unable to register at the moment.', 500);
        }
        break;

    case 'request-password-reset-otp':
        if ($method !== 'POST') {
            header('Allow: POST');
            error_response('Method not allowed.', 405);
        }

        // Rate limit: max 5 password reset OTP requests per 15 minutes per IP
        enforce_rate_limit('auth:request-password-reset-otp', 5, 900);

        // Allow guests (forgot-password page) and do not block authenticated testers.
        // The service layer enforces that the email must belong to an existing account.
        $authUser = require_auth_or_guest();
        enforce_roles((string) $authUser['role'], ['guest', 'customer', 'staff', 'admin']);

        $payload = get_json_input();
        validate_required_fields($payload, ['email']);

        $email = sanitize_email_input($payload['email']);
        validate_email_field($email);

        try {
            $authService->requestPasswordResetOtp($email);
            success_response([], auth_public_otp_message());
        } catch (InvalidArgumentException $e) {
            error_response($e->getMessage(), auth_exception_status($e));
        } catch (RuntimeException $e) {
            if (auth_exception_status($e) === 409) {
                success_response([], auth_public_otp_message());
            }

            error_response($e->getMessage(), auth_exception_status($e));
        } catch (Throwable $e) {
            error_response('Unable to send OTP at the moment.', 500);
        }
        break;

    case 'reset-password':
        if ($method !== 'POST') {
            header('Allow: POST');
            error_response('Method not allowed.', 405);
        }

        // Rate limit: max 10 password reset attempts per 15 minutes per IP
        enforce_rate_limit('auth:reset-password', 10, 900);

        // Allow all roles so authenticated callers (e.g., Postman testing) are not blocked.
        // Business enforcement (OTP match, email existence) is handled in the service layer.
        $authUser = require_auth_or_guest();
        enforce_roles((string) $authUser['role'], ['guest', 'customer', 'staff', 'admin']);

        $payload = get_json_input();
        validate_required_fields($payload, ['email', 'otp_code', 'new_password']);

        $email = sanitize_email_input($payload['email']);
        $otpCode = sanitize_string($payload['otp_code']);
        $newPassword = (string) $payload['new_password'];

        validate_email_field($email);

        try {
            $authService->resetPasswordByOtp($email, $otpCode, $newPassword);
            success_response([], 'Password reset completed.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), auth_exception_status($e));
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
