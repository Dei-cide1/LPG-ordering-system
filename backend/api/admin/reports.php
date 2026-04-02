<?php

declare(strict_types=1);

require_once __DIR__ . '/../../helpers/utils.php';
require_once __DIR__ . '/../../middleware/auth_jwt.php';
require_once __DIR__ . '/../../middleware/role_check.php';
require_once __DIR__ . '/../../middleware/validation.php';
require_once __DIR__ . '/../../services/ReportService.php';

$authUser = require_auth();
enforce_roles((string) $authUser['role'], ['admin']);

$reportService = new ReportService();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');

switch ($method) {
    case 'GET':
        try {
            $summary = $reportService->getSummary();
            success_response(['summary' => $summary], 'Reports generated successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to generate reports at the moment.', 500);
        }
        break;

    default:
        header('Allow: GET');
        error_response('Method not allowed.', 405);
}
