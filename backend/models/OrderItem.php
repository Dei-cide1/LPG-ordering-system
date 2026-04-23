<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class OrderItem
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function insertItems(int $orderId, array $items): void
    {
        $stmt = $this->db->prepare(
            'INSERT INTO order_items (order_id, product_id, quantity, purchase_type, return_empty, unit_price, subtotal)
             VALUES (:order_id, :product_id, :quantity, :purchase_type, :return_empty, :unit_price, :subtotal)'
        );

        foreach ($items as $item) {
            $stmt->execute([
                'order_id' => $orderId,
                'product_id' => (int) $item['product_id'],
                'quantity' => (int) $item['quantity'],
                'purchase_type' => $item['purchase_type'] ?? 'PURCHASE',
                'return_empty' => !empty($item['return_empty']) ? 1 : 0,
                'unit_price' => $item['unit_price'],
                'subtotal' => $item['subtotal'],
            ]);
        }
    }

    public function getByOrder(int $orderId): array
    {
        $stmt = $this->db->prepare(
            'SELECT oi.id, oi.order_id, oi.product_id, p.name AS product_name, oi.quantity, oi.purchase_type, oi.return_empty, oi.unit_price, oi.subtotal
             FROM order_items oi
             INNER JOIN products p ON p.id = oi.product_id
             WHERE oi.order_id = :order_id
             ORDER BY oi.id ASC'
        );
        $stmt->execute(['order_id' => $orderId]);

        return $stmt->fetchAll();
    }

    public function sumExchangeQuantityByOrder(int $orderId): int
    {
        $stmt = $this->db->prepare(
            'SELECT COALESCE(SUM(oi.quantity), 0)
             FROM order_items oi
             WHERE oi.order_id = :order_id
               AND oi.unit_price > 0
               AND oi.purchase_type = \'EXCHANGE\''
        );
        $stmt->execute(['order_id' => $orderId]);

        return (int) $stmt->fetchColumn();
    }
}
