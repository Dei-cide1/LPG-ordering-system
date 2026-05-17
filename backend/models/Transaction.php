<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class Transaction
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function create(int $orderId, float $amount): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO transactions (order_id, amount, payment_status)
             SELECT o.id, :amount, :payment_status
             FROM orders o
             WHERE o.id = :order_id'
        );
        $stmt->execute([
            'order_id' => $orderId,
            'amount' => $amount,
            'payment_status' => 'Unpaid',
        ]);

        return (int) $this->db->lastInsertId();
    }

    public function assignTransactionNumber(int $transactionId): string
    {
        $datePart = date('Ymd');
        $txnNumber = sprintf('TXN-%s-%04d', $datePart, $transactionId);

        $stmt = $this->db->prepare(
            'UPDATE transactions SET transaction_number = :txn_number WHERE id = :id AND transaction_number IS NULL'
        );
        $stmt->execute(['txn_number' => $txnNumber, 'id' => $transactionId]);

        return $txnNumber;
    }

    public function markPaid(int $orderId): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE transactions
             SET payment_status = :payment_status
             WHERE order_id = :order_id'
        );
        $stmt->execute([
            'order_id' => $orderId,
            'payment_status' => 'Paid',
        ]);

        return $stmt->rowCount() > 0;
    }

    public function markUnpaid(int $orderId): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE transactions
             SET payment_status = :payment_status, confirmed_by = NULL, confirmed_at = NULL
             WHERE order_id = :order_id'
        );
        $stmt->execute([
            'order_id' => $orderId,
            'payment_status' => 'Unpaid',
        ]);

        return $stmt->rowCount() > 0;
    }

    public function confirmPayment(int $orderId, int $confirmedBy): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE transactions
             SET payment_status = :payment_status,
                 confirmed_by = :confirmed_by,
                 confirmed_at = NOW()
             WHERE order_id = :order_id'
        );
        $stmt->execute([
            'order_id'       => $orderId,
            'confirmed_by'   => $confirmedBy,
            'payment_status' => 'Paid',
        ]);

        return $stmt->rowCount() > 0;
    }

    /**
     * Set the reconciliation penalty on the transaction row.
     * NEVER mutates amount — that field reflects the original checkout total.
     * Final payable = amount + additional_charge.
     */
    public function setAdditionalCharge(int $orderId, float $additionalCharge): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE transactions
             SET additional_charge = :additional_charge
             WHERE order_id = :order_id'
        );
        $stmt->execute([
            'order_id'          => $orderId,
            'additional_charge' => $additionalCharge,
        ]);

        return $stmt->rowCount() > 0;
    }

    public function getByOrder(int $orderId): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT t.id, t.transaction_number, t.order_id, o.customer_id,
                    t.amount, t.additional_charge, t.payment_status,
                    t.confirmed_by, t.confirmed_at
             FROM transactions t
             INNER JOIN orders o ON o.id = t.order_id
             WHERE t.order_id = :order_id
             LIMIT 1'
        );
        $stmt->execute(['order_id' => $orderId]);
        $transaction = $stmt->fetch();

        return $transaction ?: null;
    }
}
