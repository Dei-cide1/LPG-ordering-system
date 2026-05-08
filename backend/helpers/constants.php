<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/env.php';

if (!function_exists('resolve_backend_config_path')) {
    function resolve_backend_config_path(string $value, string $defaultPath): string
    {
        $trimmed = trim($value);
        if ($trimmed === '') {
            return $defaultPath;
        }

        $normalized = str_replace(['/', '\\'], DIRECTORY_SEPARATOR, $trimmed);
        $isAbsolute = preg_match('/^[A-Za-z]:\\\\/', $normalized) === 1 || str_starts_with($normalized, DIRECTORY_SEPARATOR);

        if ($isAbsolute) {
            return $normalized;
        }

        return dirname(__DIR__) . DIRECTORY_SEPARATOR . ltrim($normalized, DIRECTORY_SEPARATOR);
    }
}

if (!defined('APP_ENV')) {
    define('APP_ENV', strtolower((string) (getenv('APP_ENV') ?: 'development')));
}

if (!defined('APP_DEBUG')) {
    $defaultDebug = APP_ENV !== 'production' ? 'true' : 'false';
    define('APP_DEBUG', filter_var((string) (getenv('APP_DEBUG') ?: $defaultDebug), FILTER_VALIDATE_BOOLEAN));
}

if (!defined('APP_TIMEZONE')) {
    define('APP_TIMEZONE', getenv('APP_TIMEZONE') ?: 'Asia/Manila');
}

if (!defined('APP_PUBLIC_URL')) {
    define('APP_PUBLIC_URL', rtrim((string) (getenv('APP_PUBLIC_URL') ?: ''), '/'));
}

if (!defined('JWT_SECRET')) {
    define('JWT_SECRET', getenv('JWT_SECRET') ?: 'replace-this-secret-in-production');
}

if (!defined('JWT_ISSUER')) {
    define('JWT_ISSUER', getenv('JWT_ISSUER') ?: 'aj-trading-system');
}

if (!defined('JWT_TTL_SECONDS')) {
    define('JWT_TTL_SECONDS', (int) (getenv('JWT_TTL_SECONDS') ?: 86400));
}

if (!defined('APP_ERROR_LOG')) {
    define(
        'APP_ERROR_LOG',
        resolve_backend_config_path(
            (string) (getenv('APP_ERROR_LOG') ?: ''),
            dirname(__DIR__) . DIRECTORY_SEPARATOR . 'logs' . DIRECTORY_SEPARATOR . 'php-error.log'
        )
    );
}

if (!defined('PRODUCT_IMAGE_MAX_BYTES')) {
    define('PRODUCT_IMAGE_MAX_BYTES', (int) (getenv('PRODUCT_IMAGE_MAX_BYTES') ?: 2097152));
}

if (!defined('REQUEST_BODY_MAX_BYTES')) {
    $defaultRequestBodyMaxBytes = max(262144, PRODUCT_IMAGE_MAX_BYTES + 524288);
    define('REQUEST_BODY_MAX_BYTES', (int) (getenv('REQUEST_BODY_MAX_BYTES') ?: $defaultRequestBodyMaxBytes));
}

if (!defined('QUERY_STRING_MAX_BYTES')) {
    define('QUERY_STRING_MAX_BYTES', (int) (getenv('QUERY_STRING_MAX_BYTES') ?: 4096));
}

if (!defined('MAX_INPUT_STRING_LENGTH')) {
    define('MAX_INPUT_STRING_LENGTH', (int) (getenv('MAX_INPUT_STRING_LENGTH') ?: 2048));
}

if (!defined('MAX_INPUT_ARRAY_ITEMS')) {
    define('MAX_INPUT_ARRAY_ITEMS', (int) (getenv('MAX_INPUT_ARRAY_ITEMS') ?: 100));
}

if (!defined('MAX_INPUT_DEPTH')) {
    define('MAX_INPUT_DEPTH', (int) (getenv('MAX_INPUT_DEPTH') ?: 10));
}

if (!defined('MAX_INPUT_KEY_LENGTH')) {
    define('MAX_INPUT_KEY_LENGTH', (int) (getenv('MAX_INPUT_KEY_LENGTH') ?: 100));
}

$logDirectory = dirname(APP_ERROR_LOG);
if (!is_dir($logDirectory)) {
    @mkdir($logDirectory, 0775, true);
}

ini_set('display_errors', APP_DEBUG ? '1' : '0');
ini_set('display_startup_errors', APP_DEBUG ? '1' : '0');
ini_set('log_errors', '1');
ini_set('error_log', APP_ERROR_LOG);
error_reporting(E_ALL);

date_default_timezone_set(APP_TIMEZONE);
