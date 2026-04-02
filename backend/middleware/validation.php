<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/response.php';

if (!function_exists('validate_required_fields')) {
    function validate_required_fields(array $payload, array $required): void
    {
        $missing = [];

        foreach ($required as $field) {
            if (!array_key_exists($field, $payload) || $payload[$field] === '' || $payload[$field] === null) {
                $missing[] = $field;
            }
        }

        if ($missing !== []) {
            error_response('Missing required fields.', 422, ['missing' => $missing]);
        }
    }
}

if (!function_exists('validate_email_field')) {
    function validate_email_field(string $email): void
    {
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            error_response('Invalid email format.', 422);
        }
    }
}

if (!function_exists('validate_allowed_value')) {
    function validate_allowed_value(string $field, string $value, array $allowed): void
    {
        if (!in_array($value, $allowed, true)) {
            error_response('Invalid ' . $field . ' value.', 422, [
                'field' => $field,
                'allowed' => $allowed,
            ]);
        }
    }
}

if (!function_exists('sanitize_string')) {
    function sanitize_string(mixed $value): string
    {
        return trim(strip_tags((string) ($value ?? '')));
    }
}

if (!function_exists('sanitize_nullable_string')) {
    function sanitize_nullable_string(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $sanitized = sanitize_string($value);
        return $sanitized === '' ? null : $sanitized;
    }
}

if (!function_exists('sanitize_email_input')) {
    function sanitize_email_input(mixed $value): string
    {
        return strtolower(trim((string) ($value ?? '')));
    }
}

if (!function_exists('sanitize_int_input')) {
    function sanitize_int_input(mixed $value): int
    {
        if (is_int($value)) {
            return $value;
        }

        if (is_string($value)) {
            $value = trim($value);
        }

        return filter_var($value, FILTER_VALIDATE_INT) !== false
            ? (int) $value
            : 0;
    }
}

if (!function_exists('sanitize_bool_input')) {
    function sanitize_bool_input(mixed $value): bool
    {
        if (is_bool($value)) {
            return $value;
        }

        if (is_int($value)) {
            return $value === 1;
        }

        if (is_string($value)) {
            $normalized = strtolower(trim($value));
            return in_array($normalized, ['1', 'true', 'yes', 'on'], true);
        }

        return !empty($value);
    }
}
