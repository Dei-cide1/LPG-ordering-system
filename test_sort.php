<?php
require_once __DIR__ . '/backend/config/database.php';

$db = Database::getConnection();
$sql = "SELECT id, name, stock_quantity
        FROM products
        WHERE status = 'available'
          AND is_reward = 0
        ORDER BY CASE WHEN stock_quantity > 0 THEN 1 ELSE 0 END DESC, id DESC";
$stmt = $db->query($sql);
$results = $stmt->fetchAll(PDO::FETCH_ASSOC);

print_r($results);
