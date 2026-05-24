<?php
require_once __DIR__ . '/../backend/config/database.php';
try {
    $db = Database::getConnection();
    $orders = $db->query("SELECT id, order_number, status FROM orders")->fetchAll(PDO::FETCH_ASSOC);
    echo "ORDERS:\n" . json_encode($orders, JSON_PRETTY_PRINT) . "\n";
    $deliveries = $db->query("SELECT id, order_id, staff_id FROM deliveries")->fetchAll(PDO::FETCH_ASSOC);
    echo "DELIVERIES:\n" . json_encode($deliveries, JSON_PRETTY_PRINT) . "\n";
} catch (Throwable $e) {
    echo "ERROR: " . $e->getMessage() . "\n";
}
