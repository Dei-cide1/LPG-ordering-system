<?php
try {
    require_once __DIR__ . '/../backend/services/AdminService.php';
    $adminService = new AdminService();
    
    // Test 1: all history (no filters)
    $resAll = $adminService->getOrderHistory([]);
    echo "ALL HISTORY COUNT: " . count($resAll['rows']) . "\n";
    
    // Test 2: filter by customer_id = 5
    $resCust5 = $adminService->getOrderHistory(['customer_id' => 5]);
    echo "CUSTOMER 5 HISTORY COUNT: " . count($resCust5['rows']) . "\n";
    foreach ($resCust5['rows'] as $row) {
        echo "Order #{$row['id']} - Customer ID: {$row['customer_id']}\n";
    }
    
    // Test 3: filter by customer_id = 6
    $resCust6 = $adminService->getOrderHistory(['customer_id' => 6]);
    echo "CUSTOMER 6 HISTORY COUNT: " . count($resCust6['rows']) . "\n";
    foreach ($resCust6['rows'] as $row) {
        echo "Order #{$row['id']} - Customer ID: {$row['customer_id']}\n";
    }
} catch (Throwable $e) {
    echo "ERROR: " . $e->getMessage() . "\n" . $e->getTraceAsString() . "\n";
}
