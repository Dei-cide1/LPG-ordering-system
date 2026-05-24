<?php
try {
    require_once __DIR__ . '/../backend/services/AdminService.php';
    $adminService = new AdminService();
    $deliveries = $adminService->listDeliveries();
    echo json_encode($deliveries, JSON_PRETTY_PRINT) . "\n";
} catch (Throwable $e) {
    echo "ERROR: " . $e->getMessage() . "\n" . $e->getTraceAsString() . "\n";
}
