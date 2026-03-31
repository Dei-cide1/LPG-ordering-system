<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/response.php';

if (!function_exists('enforce_roles')) {
    function enforce_roles(string $role, array $allowedRoles): void
    {
        if (!in_array($role, $allowedRoles, true)) {
            error_response('Forbidden: insufficient role permissions.', 403);
        }
    }
}
