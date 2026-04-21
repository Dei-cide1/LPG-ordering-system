<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../middleware/role_check.php';
require_once __DIR__ . '/../services/TokenService.php';
require_once __DIR__ . '/../services/AuthService.php';

if (!function_exists('get_token_log_meta')) {
    function get_token_log_meta(?string $token): array
    {
        if ($token === null || trim($token) === '') {
            return [
                'token_present' => false,
            ];
        }

        $parts = explode('.', $token);
        $meta = [
            'token_present' => true,
            'token_length' => strlen($token),
            'token_hash' => substr(hash('sha256', $token), 0, 16),
            'jwt_parts' => count($parts),
        ];

        if (count($parts) === 3) {
            $payloadJson = base64_decode(strtr($parts[1], '-_', '+/'), true);
            $payload = is_string($payloadJson) ? json_decode($payloadJson, true) : null;

            if (is_array($payload)) {
                $meta['unverified_subject'] = $payload['sub'] ?? null;
                $meta['unverified_token_version'] = $payload['token_version'] ?? null;
                $meta['unverified_issuer'] = $payload['iss'] ?? null;
                $meta['unverified_exp'] = $payload['exp'] ?? null;
                $meta['server_now'] = time();
            }
        }

        return $meta;
    }
}

if (!function_exists('log_auth_failure')) {
    function log_auth_failure(string $reason, ?array $payload = null, ?array $user = null, ?string $token = null): void
    {
        $context = [
            'reason' => $reason,
            'method' => $_SERVER['REQUEST_METHOD'] ?? '',
            'uri' => $_SERVER['REQUEST_URI'] ?? '',
            'subject' => $payload['sub'] ?? null,
            'token_version' => $payload['token_version'] ?? null,
            'user_status' => $user['status'] ?? null,
            'db_token_version' => $user['token_version'] ?? null,
        ];

        $context = array_merge($context, get_token_log_meta($token));

        error_log('AUTH_FAILURE ' . json_encode($context, JSON_UNESCAPED_SLASHES));
    }
}

if (!function_exists('validate_auth_payload_access')) {
    function validate_auth_payload_access(AuthService $authService, array $payload): ?array
    {
        $userId = (int) ($payload['sub'] ?? 0);
        if ($userId <= 0) {
            log_auth_failure('invalid_subject', $payload);
            return null;
        }

        $user = $authService->getActiveUserById($userId);
        if ($user === null) {
            log_auth_failure('inactive_or_missing_user', $payload);
            return null;
        }

        $tokenVersion = (int) ($payload['token_version'] ?? -1);
        if ((int) $user['token_version'] !== $tokenVersion) {
            log_auth_failure('token_version_mismatch', $payload, $user);
            return null;
        }

        return $authService->validateTokenAccess($payload);
    }
}

if (!function_exists('require_auth')) {
    function require_auth(array $allowedRoles = []): array
    {
        $token = get_bearer_token();

        if (!$token) {
            log_auth_failure('missing_bearer_token');
            error_response('Unauthorized: missing bearer token.', 401);
        }

        $payload = TokenService::verify($token);

        if (!$payload) {
            log_auth_failure('invalid_or_expired_token', null, null, $token);
            error_response('Unauthorized: invalid or expired token.', 401);
        }

        $authService = new AuthService();
        $user = validate_auth_payload_access($authService, $payload);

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
            log_auth_failure('invalid_or_expired_token', null, null, $token);
            error_response('Unauthorized: invalid or expired token.', 401);
        }

        $authService = new AuthService();
        $user = validate_auth_payload_access($authService, $payload);

        if ($user === null) {
            error_response('Unauthorized: token access check failed.', 401);
        }

        return $user;
    }
}
