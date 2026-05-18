<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../middleware/validation.php';
require_once __DIR__ . '/../middleware/rate_limiter.php';
require_once __DIR__ . '/../services/SystemInfoService.php';

handle_cors_preflight();
assert_request_size_limits();

// Global blanket: 300 requests per 15 minutes per IP
enforce_global_rate_limit(300, 900);

//request path = LPG-ordering-system/backend/api/auth/login
$requestPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?? '/';
//scriptname = LPG-ordering-system/backend/api/index.php dirname removes the file name and returns the directory path, which is /api in this case. We need to remove the leading slash to get the correct script directory.
$scriptDir = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? ''));
$scriptDir = rtrim($scriptDir, '/');

$routePath = $requestPath;
if ($scriptDir !== '' && str_starts_with($requestPath, $scriptDir)) {
    $routePath = substr($requestPath, strlen($scriptDir));
}

$routePath = trim((string) $routePath, '/');

if (str_starts_with($routePath, 'index.php')) {
    $routePath = trim(substr($routePath, strlen('index.php')), '/');
}

$segments = $routePath === '' ? [] : array_values(array_filter(explode('/', $routePath), static fn(string $s): bool => $s !== ''));

// Some Apache/XAMPP path combinations still leave "api" in the computed route path.
// Normalize to segments after the final "api" marker so /api/profile and /profile dispatch the same way.
$apiSegmentIndex = array_search('api', $segments, true);
if ($apiSegmentIndex !== false) {
    $segments = array_slice($segments, $apiSegmentIndex + 1);
}

$group = $segments[0] ?? null;

if ($group === null) {
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');
    if ($method !== 'GET') {
        header('Allow: GET');
        error_response('Method not allowed.', 405);
    }

    $systemInfoService = new SystemInfoService();
    $meta = $systemInfoService->getApiMeta();
    success_response($meta, 'API is available.');
}

switch ($group) {
    case 'auth':
        require_once __DIR__ . '/../routes/auth.php';
        break;

    case 'products':
        require_once __DIR__ . '/../routes/products.php';
        break;

    case 'cart':
        require_once __DIR__ . '/../routes/cart.php';
        break;

    case 'orders':
        require_once __DIR__ . '/../routes/orders.php';
        break;

    case 'profile':
        require_once __DIR__ . '/../routes/profile.php';
        break;

    case 'addresses':
        require_once __DIR__ . '/../routes/addresses.php';
        break;

    case 'service-areas':
        require_once __DIR__ . '/../routes/service-areas.php';
        break;

    case 'customer':
        require_once __DIR__ . '/../routes/customer.php';
        break;

    case 'staff':
        require_once __DIR__ . '/../routes/staff.php';
        break;

    case 'admin':
        require_once __DIR__ . '/../routes/admin.php';
        break;

    case 'settings':
        require_once __DIR__ . '/../routes/settings.php';
        break;

    default:
        error_response('Invalid route.', 404);
}
