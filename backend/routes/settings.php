<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../services/SettingsService.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');
if ($method !== 'GET') {
    header('Allow: GET');
    error_response('Method not allowed.', 405);
}

$settingsService = new SettingsService();

try {
    $publicSettings = $settingsService->getPublicSettings();
    success_response(['settings' => $publicSettings], 'Public settings retrieved successfully.');
} catch (RuntimeException $e) {
    error_response($e->getMessage(), 422);
} catch (Throwable $e) {
    error_response('Unable to retrieve settings at the moment.', 500);
}
