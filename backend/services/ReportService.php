<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class ReportService
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function getSummary(): array
    {
        return [
            'users' => $this->getUserSummary(),
            'orders' => $this->getOrderSummary(),
            'products' => $this->getProductSummary(),
            'transactions' => $this->getTransactionSummary(),
            'empty_tanks' => $this->getEmptyTankSummary(),
            'missing_returns' => $this->getMissingReturnSummary(),
            'generated_at' => date('c'),
        ];
    }

    public function getEmptyTankMonitoring(): array
    {
        return [
            'empty_tanks' => $this->getEmptyTankSummary(),
            'missing_returns' => $this->getMissingReturnSummary(),
            'generated_at' => date('c'),
        ];
    }

    private function getUserSummary(): array
    {
        $query = "SELECT role, COUNT(*) AS total FROM users GROUP BY role";
        $rows = $this->db->query($query)->fetchAll();

        $summary = [
            'admin' => 0,
            'staff' => 0,
            'customer' => 0,
            'total' => 0,
        ];

        foreach ($rows as $row) {
            $role = (string) $row['role'];
            $count = (int) $row['total'];
            if (array_key_exists($role, $summary)) {
                $summary[$role] = $count;
                $summary['total'] += $count;
            }
        }

        return $summary;
    }

    private function getOrderSummary(): array
    {
        $query = "SELECT status, COUNT(*) AS total FROM orders GROUP BY status";
        $rows = $this->db->query($query)->fetchAll();

        $statusMap = [];
        $total = 0;

        foreach ($rows as $row) {
            $status = (string) $row['status'];
            $count = (int) $row['total'];
            $statusMap[$status] = $count;
            $total += $count;
        }

        return [
            'total' => $total,
            'by_status' => $statusMap,
        ];
    }

    private function getProductSummary(): array
    {
        $total = (int) $this->db->query('SELECT COUNT(*) FROM products')->fetchColumn();
        $available = (int) $this->db->query("SELECT COUNT(*) FROM products WHERE status = 'available'")->fetchColumn();
        $lowStock = (int) $this->db->query('SELECT COUNT(*) FROM products WHERE stock_quantity <= 10')->fetchColumn();

        return [
            'total' => $total,
            'available' => $available,
            'low_stock' => $lowStock,
        ];
    }

    private function getTransactionSummary(): array
    {
        $paidCount = (int) $this->db->query("SELECT COUNT(*) FROM transactions WHERE payment_status = 'Paid'")->fetchColumn();
        $unpaidCount = (int) $this->db->query("SELECT COUNT(*) FROM transactions WHERE payment_status = 'Unpaid'")->fetchColumn();

        $paidAmount = $this->db->query("SELECT COALESCE(SUM(amount), 0) FROM transactions WHERE payment_status = 'Paid'")->fetchColumn();
        $unpaidAmount = $this->db->query("SELECT COALESCE(SUM(amount), 0) FROM transactions WHERE payment_status = 'Unpaid'")->fetchColumn();

        return [
            'paid_count' => $paidCount,
            'unpaid_count' => $unpaidCount,
            'paid_amount' => round((float) $paidAmount, 2),
            'unpaid_amount' => round((float) $unpaidAmount, 2),
        ];
    }

    private function getEmptyTankSummary(): array
    {
        $rows = $this->db->query(
            'SELECT et.product_id, p.name AS product_name, p.size AS product_size, et.quantity, et.updated_at
             FROM empty_tanks et
             INNER JOIN products p ON p.id = et.product_id
             ORDER BY et.product_id ASC'
        )->fetchAll();

        $totalQuantity = 0;
        foreach ($rows as $row) {
            $totalQuantity += (int) $row['quantity'];
        }

        return [
            'total_quantity' => $totalQuantity,
            'by_product' => $rows,
        ];
    }

    private function getMissingReturnSummary(): array
    {
        $query = "SELECT o.id AS order_id,
                         d.staff_id,
                         o.customer_id,
                         SUM(CASE WHEN oi.return_empty = 1 THEN oi.quantity ELSE 0 END) AS declared_return_qty,
                         d.empty_received,
                         d.delivered_at
                  FROM deliveries d
                  INNER JOIN orders o ON o.id = d.order_id
                  INNER JOIN order_items oi ON oi.order_id = o.id
                  WHERE o.status = 'Delivered'
                  GROUP BY o.id, d.staff_id, o.customer_id, d.empty_received, d.delivered_at
                  HAVING declared_return_qty > 0 AND d.empty_received = 0
                  ORDER BY o.id DESC";

        $rows = $this->db->query($query)->fetchAll();

        return [
            'count' => count($rows),
            'records' => $rows,
        ];
    }
}
