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
