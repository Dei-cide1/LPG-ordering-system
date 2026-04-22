<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../middleware/role_check.php';
require_once __DIR__ . '/../services/TokenService.php';
require_once __DIR__ . '/../services/AuthService.php';

if (!function_exists('require_auth')) {
    function require_auth(array $allowedRoles = []): array
    {
        $token = get_bearer_token();

        if (!$token) {
            error_response('Unauthorized: missing bearer token.', 401);
        }

        $payload = TokenService::verify($token);

        if (!$payload) {
            error_response('Unauthorized: invalid or expired token.', 401);
        }

        $authService = new AuthService();
        $user = $authService->validateTokenAccess($payload);

        if ($user === null) {
            error_response('Unauthorized: token access check failed.', 401);
        }

        if ($allowedRoles !== []) {
            enforce_roles($user['role'], $allowedRoles);
        }

        return $user;
    }
}

if (!function_exists('require_auth_or_guest')) {
    function require_auth_or_guest(): array
    {
        $token = get_bearer_token();

        if (!$token) {
            return [
                'id' => null,
                'role' => 'guest',
            ];
        }

        $payload = TokenService::verify($token);

        if (!$payload) {
            error_response('Unauthorized: invalid or expired token.', 401);
        }

        $authService = new AuthService();
        $user = $authService->validateTokenAccess($payload);

        if ($user === null) {
            error_response('Unauthorized: token access check failed.', 401);
        }

        return $user;
    }
}
