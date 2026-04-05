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

    public function getSummary(): array
    {
        return [
            'users' => $this->getUserSummary(),
            'orders' => $this->getOrderSummary(),
            'products' => $this->getProductSummary(),
            'transactions' => $this->getTransactionSummary(),
            'empty_tanks' => $this->getEmptyTankSummary(),
            'empty_return_totals' => $this->getEmptyReturnTotals(),
            'missing_returns' => $this->getMissingReturnSummary(),
            'generated_at' => date('c'),
        ];
    }

    public function getEmptyTankMonitoring(): array
    {
        return [
            'empty_tanks' => $this->getEmptyTankSummary(),
            'empty_return_totals' => $this->getEmptyReturnTotals(),
            'missing_returns' => $this->getMissingReturnSummary(),
            'generated_at' => date('c'),
        ];
    }

    private function getUserSummary(): array
    {
        $rows = $this->reportModel->getUserRoleCounts();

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
        $rows = $this->reportModel->getOrderStatusCounts();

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
        $total = $this->reportModel->getProductTotalCount();
        $available = $this->reportModel->getAvailableProductCount();
        $lowStock = $this->reportModel->getLowStockProductCount();

        return [
            'total' => $total,
            'available' => $available,
            'low_stock' => $lowStock,
        ];
    }

    private function getTransactionSummary(): array
    {
        $paidCount = $this->reportModel->getTransactionCountByStatus('Paid');
        $unpaidCount = $this->reportModel->getTransactionCountByStatus('Unpaid');
        $paidAmount = $this->reportModel->getTransactionAmountByStatus('Paid');
        $unpaidAmount = $this->reportModel->getTransactionAmountByStatus('Unpaid');

        return [
            'paid_count' => $paidCount,
            'unpaid_count' => $unpaidCount,
            'paid_amount' => round((float) $paidAmount, 2),
            'unpaid_amount' => round((float) $unpaidAmount, 2),
        ];
    }

    private function getEmptyTankSummary(): array
    {
        $rows = $this->reportModel->getEmptyTanksWithProductMeta();

        $totalQuantity = 0;
        foreach ($rows as $row) {
            $totalQuantity += (int) $row['quantity'];
        }

        return [
            'total_quantity' => $totalQuantity,
            'by_product' => $rows,
        ];
    }

    private function getEmptyReturnTotals(): array
    {
        $declaredForReturn = $this->reportModel->getDeclaredReturnQuantityTotal();
        $confirmedReturned = $this->reportModel->getConfirmedReturnedQuantityTotal();

        return [
            'declared_for_return' => $declaredForReturn,
            'confirmed_returned' => $confirmedReturned,
            'missing' => max(0, $declaredForReturn - $confirmedReturned),
        ];
    }

    private function getMissingReturnSummary(): array
    {
        $rows = $this->reportModel->getMissingReturnRecords();

        $missingQuantity = 0;
        foreach ($rows as $row) {
            $missingQuantity += (int) $row['declared_return_qty'];
        }

        return [
            'count' => count($rows),
            'missing_quantity' => $missingQuantity,
            'records' => $rows,
        ];
    }
}
