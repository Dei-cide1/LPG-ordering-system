<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/Report.php';

class ReportService
{
    private Report $reportModel;

    public function __construct()
    {
        $this->reportModel = new Report();
    }

    /**
     * Full analytics payload consumed by the Analytics page.
     * Date filters apply to time-based metrics (trends, revenue, order counts).
     * All-time metrics (peak hours, active staff, low stock) remain global.
     */
    public function getFullAnalytics(?string $startDate = null, ?string $endDate = null): array
    {
        return [
            // ── Core KPIs ─────────────────────────────────────────────────────
            'kpis' => [
                'total_orders'             => array_sum(array_column($this->reportModel->getOrderStatusCounts(), 'total')),
                'completed_deliveries'     => $this->reportModel->getCompletedDeliveriesCount($startDate, $endDate),
                'failed_deliveries'        => $this->reportModel->getFailedDeliveriesCount($startDate, $endDate),
                'cancelled_orders'         => $this->reportModel->getCancelledOrdersCount($startDate, $endDate),
                'total_revenue'            => $this->reportModel->getTotalRevenue($startDate, $endDate),
                'pending_orders'           => $this->reportModel->getPendingOrdersCount(),
                'active_customers'         => $this->reportModel->getActiveCustomersCount(),
                'active_staff_deliveries'  => $this->reportModel->getActiveStaffDeliveriesCount(),
            ],

            // ── Order Analytics ───────────────────────────────────────────────
            'order_trends'    => $this->reportModel->getOrderTrends($startDate, $endDate),
            'order_statuses'  => $this->normalizeOrderStatusCounts(),

            // ── Revenue Analytics ─────────────────────────────────────────────
            'revenue_trends'      => $this->reportModel->getRevenueTrends($startDate, $endDate),
            'transaction_summary' => $this->getTransactionSummary(),

            // ── Delivery Performance ──────────────────────────────────────────
            'failure_reasons'         => $this->reportModel->getDeliveryFailureReasons($startDate, $endDate),
            'avg_delivery_minutes'    => $this->reportModel->getAverageDeliveryTimeMinutes(),

            // ── Inventory ─────────────────────────────────────────────────────
            'most_sold_products'  => $this->reportModel->getMostSoldProducts(5, $startDate, $endDate),
            'low_stock_products'  => $this->reportModel->getLowStockProducts(),
            'empty_cylinder_flow' => $this->normalizeEmptyCylinderFlow($startDate, $endDate),
            'product_summary'     => [
                'total'     => $this->reportModel->getProductTotalCount(),
                'available' => $this->reportModel->getAvailableProductCount(),
                'low_stock' => $this->reportModel->getLowStockProductCount(),
            ],

            // ── Customer Behavior ─────────────────────────────────────────────
            'top_service_areas' => $this->reportModel->getTopServiceAreas(5, $startDate, $endDate),

            // ── Operational Insights (All-time) ───────────────────────────────
            'peak_ordering_hours' => $this->normalizePeakHours(),
            'peak_delivery_days'  => $this->reportModel->getPeakDeliveryDays(),

            // ── Cancellation Analytics ────────────────────────────────────────
            'cancellation_count' => $this->reportModel->getCancellationCount($startDate, $endDate),

            'generated_at' => date('c'),
        ];
    }

    /**
     * Legacy summary method kept for backward compatibility.
     */
    public function getSummary(): array
    {
        return [
            'users'                => $this->getUserSummary(),
            'orders'               => $this->getOrderSummary(),
            'products'             => $this->getProductSummary(),
            'transactions'         => $this->getTransactionSummary(),
            'empty_tanks'          => $this->getEmptyTankSummary(),
            'empty_return_totals'  => $this->getEmptyReturnTotals(),
            'missing_returns'      => $this->getMissingReturnSummary(),
            'generated_at'         => date('c'),
        ];
    }

    public function getEmptyTankMonitoring(): array
    {
        return [
            'empty_tanks'         => $this->getEmptyTankSummary(),
            'empty_return_totals' => $this->getEmptyReturnTotals(),
            'missing_returns'     => $this->getMissingReturnSummary(),
            'generated_at'        => date('c'),
        ];
    }

    public function getMissingTankReport(): array
    {
        $summary = $this->getMissingReturnSummary();
        $records = [];

        foreach ($summary['records'] as $row) {
            $records[] = [
                'order_id' => (int) $row['order_id'],
                'staff_id' => (int) $row['staff_id'],
                'expected' => (int) $row['declared_return_qty'],
                'received' => (int) ($row['returned_qty'] ?? 0),
            ];
        }

        return [
            'count'        => count($records),
            'records'      => $records,
            'generated_at' => date('c'),
        ];
    }

    public function getOrdersReport(?string $startDate = null, ?string $endDate = null): array
    {
        return [
            'filters' => [
                'start_date' => $startDate,
                'end_date'   => $endDate,
            ],
            'orders'       => $this->reportModel->getOrdersReport($startDate, $endDate),
            'generated_at' => date('c'),
        ];
    }

    public function getDeliveriesReport(?string $startDate = null, ?string $endDate = null): array
    {
        return [
            'filters' => [
                'start_date' => $startDate,
                'end_date'   => $endDate,
            ],
            'deliveries'   => $this->reportModel->getDeliveriesReport($startDate, $endDate),
            'generated_at' => date('c'),
        ];
    }

    public function getSalesReport(?string $startDate = null, ?string $endDate = null): array
    {
        $sales       = $this->reportModel->getSalesReport($startDate, $endDate);
        $totalAmount = 0.0;

        foreach ($sales as $row) {
            if ((string) $row['payment_status'] === 'Paid') {
                $totalAmount += (float) $row['amount'];
            }
        }

        return [
            'filters' => [
                'start_date' => $startDate,
                'end_date'   => $endDate,
            ],
            'total_paid_amount' => round($totalAmount, 2),
            'sales'             => $sales,
            'generated_at'      => date('c'),
        ];
    }

    // ─── Private helpers ──────────────────────────────────────────────────────

    private function normalizeOrderStatusCounts(): array
    {
        $rows = $this->reportModel->getOrderStatusCounts();
        $map  = [];
        foreach ($rows as $row) {
            $map[(string) $row['status']] = (int) $row['total'];
        }
        return $map;
    }

    private function normalizeEmptyCylinderFlow(?string $startDate, ?string $endDate): array
    {
        $rows = $this->reportModel->getEmptyCylinderFlow($startDate, $endDate);
        if (empty($rows)) {
            return ['expected' => 0, 'returned' => 0, 'missing' => 0];
        }
        $row = $rows[0];
        return [
            'expected' => (int) ($row['expected'] ?? 0),
            'returned' => (int) ($row['returned'] ?? 0),
            'missing'  => (int) ($row['missing']  ?? 0),
        ];
    }

    private function normalizePeakHours(): array
    {
        $rows   = $this->reportModel->getPeakOrderingHours();
        $result = [];
        for ($h = 0; $h < 24; $h++) {
            $result[$h] = 0;
        }
        foreach ($rows as $row) {
            $result[(int) $row['hour']] = (int) $row['total'];
        }
        return array_values($result);
    }

    private function getUserSummary(): array
    {
        $rows    = $this->reportModel->getUserRoleCounts();
        $summary = ['admin' => 0, 'staff' => 0, 'customer' => 0, 'total' => 0];

        foreach ($rows as $row) {
            $role  = (string) $row['role'];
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
        $rows     = $this->reportModel->getOrderStatusCounts();
        $statusMap = [];
        $total     = 0;

        foreach ($rows as $row) {
            $status            = (string) $row['status'];
            $count             = (int) $row['total'];
            $statusMap[$status] = $count;
            $total             += $count;
        }

        return ['total' => $total, 'by_status' => $statusMap];
    }

    private function getProductSummary(): array
    {
        return [
            'total'     => $this->reportModel->getProductTotalCount(),
            'available' => $this->reportModel->getAvailableProductCount(),
            'low_stock' => $this->reportModel->getLowStockProductCount(),
        ];
    }

    private function getTransactionSummary(): array
    {
        $paidCount   = $this->reportModel->getTransactionCountByStatus('Paid');
        $unpaidCount = $this->reportModel->getTransactionCountByStatus('Unpaid');
        $paidAmount  = $this->reportModel->getTransactionAmountByStatus('Paid');
        $unpaidAmount = $this->reportModel->getTransactionAmountByStatus('Unpaid');

        return [
            'paid_count'   => $paidCount,
            'unpaid_count' => $unpaidCount,
            'paid_amount'  => round((float) $paidAmount, 2),
            'unpaid_amount' => round((float) $unpaidAmount, 2),
        ];
    }

    private function getEmptyTankSummary(): array
    {
        $totals = $this->getEmptyReturnTotals();
        return ['total_quantity' => $totals['confirmed_returned'], 'by_product' => []];
    }

    private function getEmptyReturnTotals(): array
    {
        $declaredForReturn  = $this->reportModel->getDeclaredReturnQuantityTotal();
        $confirmedReturned  = $this->reportModel->getConfirmedReturnedQuantityTotal();

        return [
            'declared_for_return' => $declaredForReturn,
            'confirmed_returned'  => $confirmedReturned,
            'missing'             => max(0, $declaredForReturn - $confirmedReturned),
        ];
    }

    private function getMissingReturnSummary(): array
    {
        $rows            = $this->reportModel->getMissingReturnRecords();
        $missingQuantity = 0;

        foreach ($rows as $row) {
            $missingQuantity += max(0, (int) $row['declared_return_qty'] - (int) ($row['returned_qty'] ?? 0));
        }

        return [
            'count'            => count($rows),
            'missing_quantity' => $missingQuantity,
            'records'          => $rows,
        ];
    }
}
