<?php

declare(strict_types=1);

require_once __DIR__ . '/response.php';
require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/constants.php';

if (!function_exists('assert_request_size_limits')) {
    function assert_request_size_limits(): void
    {
        $contentLength = isset($_SERVER['CONTENT_LENGTH']) ? trim((string) $_SERVER['CONTENT_LENGTH']) : '';
        if ($contentLength !== '' && ctype_digit($contentLength) && (int) $contentLength > REQUEST_BODY_MAX_BYTES) {
            error_response('Request body is too large.', 413);
        }

        $queryString = (string) ($_SERVER['QUERY_STRING'] ?? '');
        if ($queryString !== '' && strlen($queryString) > QUERY_STRING_MAX_BYTES) {
            error_response('Query string is too large.', 414);
        }
    }
}

if (!function_exists('validate_decoded_input_shape')) {
    /**
     * @param mixed $value
     */
    function validate_decoded_input_shape(mixed $value, int $depth = 0): void
    {
        if ($depth > MAX_INPUT_DEPTH) {
            error_response('Input is too deeply nested.', 422);
        }

        if (!is_array($value)) {
            return;
        }

        if (count($value) > MAX_INPUT_ARRAY_ITEMS) {
            error_response('Input contains too many items.', 422);
        }

        foreach ($value as $key => $item) {
            if (is_string($key)) {
                if ($key === '' || strlen($key) > MAX_INPUT_KEY_LENGTH) {
                    error_response('Input contains an invalid field name.', 422);
                }

                if (!mb_check_encoding($key, 'UTF-8')) {
                    error_response('Input contains malformed text.', 422);
                }
            }

            if (is_string($item)) {
                if (!mb_check_encoding($item, 'UTF-8')) {
                    error_response('Input contains malformed text.', 422);
                }

                if (strlen($item) > MAX_INPUT_STRING_LENGTH) {
                    error_response('Input contains an oversized text field.', 422);
                }
            }

            if (is_array($item)) {
                validate_decoded_input_shape($item, $depth + 1);
            }
        }
    }
}

if (!function_exists('get_json_input')) {
    function get_json_input(): array
    {
        assert_request_size_limits();

        $raw = file_get_contents('php://input');

        if ($raw === false || trim($raw) === '') {
            return [];
        }

        if (strlen($raw) > REQUEST_BODY_MAX_BYTES) {
            error_response('Request body is too large.', 413);
        }

        if (!mb_check_encoding($raw, 'UTF-8')) {
            error_response('Invalid JSON payload encoding.', 422);
        }

        try {
            $decoded = json_decode($raw, true, MAX_INPUT_DEPTH, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            error_response('Invalid JSON payload.', 422);
        }

        if (!is_array($decoded)) {
            error_response('Invalid JSON payload.', 422);
        }

        validate_decoded_input_shape($decoded);

        return $decoded;
    }
}

if (!function_exists('require_method')) {
    function require_method(string $method): void
    {
        if (strtoupper($_SERVER['REQUEST_METHOD'] ?? '') !== strtoupper($method)) {
            header('Allow: ' . strtoupper($method));
            error_response('Method not allowed.', 405);
        }
    }
}

if (!function_exists('get_bearer_token')) {
    function get_bearer_token(): ?string
    {
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';

        if ($header === '' && function_exists('getallheaders')) {
            $headers = getallheaders();
            $header = $headers['Authorization'] ?? $headers['authorization'] ?? '';
        }

        if (preg_match('/Bearer\s+(.*)$/i', $header, $matches) !== 1) {
            return $_GET['token'] ?? null;
        }

        return trim($matches[1]);
    }
}

if (!function_exists('apply_cors_headers')) {
    function apply_cors_headers(): void
    {
        $origin = trim((string) ($_SERVER['HTTP_ORIGIN'] ?? ''));
        $originNormalized = rtrim($origin, '/');

        // Use env_value if available, else fallback to getenv
        $rawEnvVal = '';
        if (function_exists('env_value')) {
            $rawEnvVal = env_value('CORS_ALLOWED_ORIGINS');
        }
        if (trim($rawEnvVal) === '') {
            $rawEnvVal = (string) getenv('CORS_ALLOWED_ORIGINS');
        }
        if (trim($rawEnvVal) === '') {
            $rawEnvVal = 'https://ajtrading.onrender.com,https://lpg-ordering-system-frontend.onrender.com,http://localhost,http://localhost:8080,http://127.0.0.1';
        }

        $allowedOrigins = array_values(array_filter(array_map(
            static function(string $value): string {
                return rtrim(trim($value, " \t\n\r\0\x0B\"'"), '/');
            },
            explode(',', $rawEnvVal)
        )));

        $allowAllOrigins = in_array('*', $allowedOrigins, true);

        if ($allowAllOrigins) {
            header('Access-Control-Allow-Origin: *');
        } elseif ($originNormalized !== '') {
            $matched = false;
            foreach ($allowedOrigins as $allowed) {
                if (strcasecmp($originNormalized, $allowed) === 0) {
                    $matched = true;
                    break;
                }
            }
            if ($matched) {
                header('Access-Control-Allow-Origin: ' . $origin);
                header('Vary: Origin');
            }
        }

        if (!$allowAllOrigins) {
            header('Access-Control-Allow-Credentials: true');
        }

        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
        header('Access-Control-Max-Age: 86400');
    }
}

if (!function_exists('handle_cors_preflight')) {
    function handle_cors_preflight(): void
    {
        apply_cors_headers();

        if (strtoupper($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
            http_response_code(204);
            exit;
        }
    }
}
