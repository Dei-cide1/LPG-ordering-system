<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/env.php';

if (!defined('APP_TIMEZONE')) {
    define('APP_TIMEZONE', getenv('APP_TIMEZONE') ?: 'Asia/Manila');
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

date_default_timezone_set(APP_TIMEZONE);
