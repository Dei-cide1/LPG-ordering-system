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
    function sanitize_string(mixed $value, int $maxLength = MAX_INPUT_STRING_LENGTH): string
    {
        if ($value === null) {
            return '';
        }

        if (is_array($value) || is_object($value)) {
            error_response('Invalid text input.', 422);
        }

        if (!is_scalar($value)) {
            error_response('Invalid text input.', 422);
        }

        $normalized = (string) $value;
        if (!mb_check_encoding($normalized, 'UTF-8')) {
            error_response('Input contains malformed text.', 422);
        }

        if (strlen($normalized) > $maxLength) {
            error_response('Text input is too long.', 422);
        }

        if (preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $normalized) === 1) {
            error_response('Input contains invalid control characters.', 422);
        }

        return trim(strip_tags($normalized));
    }
}

if (!function_exists('sanitize_nullable_string')) {
    function sanitize_nullable_string(mixed $value, int $maxLength = MAX_INPUT_STRING_LENGTH): ?string
    {
        if ($value === null) {
            return null;
        }

        $sanitized = sanitize_string($value, $maxLength);
        return $sanitized === '' ? null : $sanitized;
    }
}

if (!function_exists('sanitize_email_input')) {
    function sanitize_email_input(mixed $value): string
    {
        $sanitized = strtolower(trim(sanitize_string($value, 254)));
        return $sanitized;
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

        if (!is_string($value) && !is_float($value)) {
            error_response('Invalid integer input.', 422);
        }

        if (is_float($value) && floor($value) !== $value) {
            error_response('Invalid integer input.', 422);
        }

        if (is_string($value) && preg_match('/^-?\d+$/', $value) !== 1) {
            error_response('Invalid integer input.', 422);
        }

        return (int) $value;
    }
}

if (!function_exists('sanitize_bool_input')) {
    function sanitize_bool_input(mixed $value): bool
    {
        if (is_bool($value)) {
            return $value;
        }

        if (is_int($value)) {
            if (!in_array($value, [0, 1], true)) {
                error_response('Invalid boolean input.', 422);
            }

            return $value === 1;
        }

        if (is_string($value)) {
            $normalized = strtolower(trim($value));
            if (in_array($normalized, ['1', 'true', 'yes', 'on'], true)) {
                return true;
            }

            if (in_array($normalized, ['0', 'false', 'no', 'off'], true)) {
                return false;
            }

            error_response('Invalid boolean input.', 422);
        }

        if ($value !== null) {
            error_response('Invalid boolean input.', 422);
        }

        return !empty($value);
    }
}

if (!function_exists('sanitize_float_input')) {
    function sanitize_float_input(mixed $value): float
    {
        if (is_int($value) || is_float($value)) {
            return (float) $value;
        }

        if (!is_string($value)) {
            error_response('Invalid numeric input.', 422);
        }

        $normalized = trim($value);
        if ($normalized === '' || preg_match('/^-?(?:\d+|\d*\.\d+)$/', $normalized) !== 1) {
            error_response('Invalid numeric input.', 422);
        }

        return (float) $normalized;
    }
}
