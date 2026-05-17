<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/Transaction.php';

class TransactionService
{
    private Transaction $transactionModel;

    public function __construct()
    {
        $this->transactionModel = new Transaction();
    }

    public function createCodTransactionRecord(int $orderId, float $amount): int
    {
        if ($orderId <= 0 || $amount < 0) {
            throw new RuntimeException('Invalid transaction payload.');
        }

        $existing = $this->transactionModel->getByOrder($orderId);
        if ($existing) {
            return (int) $existing['id'];
        }

        $transactionId = $this->transactionModel->create($orderId, $amount);
        if ($transactionId <= 0) {
            throw new RuntimeException('Unable to create COD transaction.');
        }

        $this->transactionModel->assignTransactionNumber($transactionId);

        return $transactionId;
    }

    public function markPaid(int $orderId): void
    {
        if ($orderId <= 0) {
            throw new RuntimeException('Invalid order id.');
        }

        $updated = $this->transactionModel->markPaid($orderId);
        if (!$updated) {
            throw new RuntimeException('Transaction not found or already paid.');
        }
    }

    public function markUnpaid(int $orderId): void
    {
        if ($orderId <= 0) {
            throw new RuntimeException('Invalid order id.');
        }

        $updated = $this->transactionModel->markUnpaid($orderId);
        if (!$updated) {
            throw new RuntimeException('Transaction not found or already unpaid.');
        }
    }

    public function confirmPaymentOnDelivery(int $orderId, int $staffId): void
    {
        if ($orderId <= 0 || $staffId <= 0) {
            throw new RuntimeException('Invalid payment confirmation payload.');
        }

        $updated = $this->transactionModel->confirmPayment($orderId, $staffId);
        if (!$updated) {
            throw new RuntimeException('Unable to confirm delivery payment.');
        }
    }

    public function getByOrder(int $orderId): ?array
    {
        if ($orderId <= 0) {
            throw new RuntimeException('Invalid order id.');
        }

        return $this->transactionModel->getByOrder($orderId);
    }
}
