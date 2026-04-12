<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../services/ServiceAreaService.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');
if ($method !== 'GET') {
    header('Allow: GET');
    error_response('Method not allowed.', 405);
}

$serviceAreaService = new ServiceAreaService();

try {
    $areas = $serviceAreaService->getActiveAreas();
    success_response(['service_areas' => $areas], 'Service areas retrieved successfully.');
} catch (RuntimeException $e) {
    error_response($e->getMessage(), 422);
} catch (Throwable $e) {
    error_response('Unable to retrieve service areas at the moment.', 500);
}
