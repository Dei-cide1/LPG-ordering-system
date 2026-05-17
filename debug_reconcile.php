<?php
// TEMPORARY DIAGNOSTIC — DELETE THIS FILE AFTER USE
declare(strict_types=1);
require_once __DIR__ . '/backend/config/database.php';

$db = Database::getConnection();

echo '<pre style="font-family:monospace;font-size:13px;padding:20px;">';

// 1. Check deliveries with any reconciliation data
echo "=== DELIVERIES WITH RECONCILIATION DATA ===\n";
$stmt = $db->query(
    "SELECT d.id, d.order_id, d.missing_empty_qty, d.additional_charge, 
            d.reconciliation_status, o.status AS order_status, o.order_number
     FROM deliveries d
     JOIN orders o ON o.id = d.order_id
     ORDER BY d.id DESC
     LIMIT 20"
);
$rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
foreach ($rows as $row) {
    echo sprintf(
        "delivery_id=%-4d order_id=%-4d order=%s status=%-20s missing_qty=%-3d additional_charge=%.2f recon=%s\n",
        $row['id'], $row['order_id'], $row['order_number'] ?? 'N/A',
        $row['order_status'], $row['missing_empty_qty'],
        $row['additional_charge'], $row['reconciliation_status']
    );
}

// 2. Check schema — confirm columns exist
echo "\n=== DELIVERIES TABLE COLUMNS ===\n";
$stmt2 = $db->query("SHOW COLUMNS FROM deliveries LIKE '%empty%'");
foreach ($stmt2->fetchAll(PDO::FETCH_ASSOC) as $col) {
    echo $col['Field'] . " (" . $col['Type'] . ")\n";
}
$stmt3 = $db->query("SHOW COLUMNS FROM deliveries LIKE 'additional%'");
foreach ($stmt3->fetchAll(PDO::FETCH_ASSOC) as $col) {
    echo $col['Field'] . " (" . $col['Type'] . ")\n";
}

echo '</pre>';
