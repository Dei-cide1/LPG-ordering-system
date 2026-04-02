<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class Address
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function getByCustomer(int $customerId): array
    {
        $stmt = $this->db->prepare(
            'SELECT id, customer_id, label, house_street, barangay_id, city, is_default, created_at
             FROM customer_addresses
             WHERE customer_id = :customer_id
             ORDER BY is_default DESC, id DESC'
        );
        $stmt->execute(['customer_id' => $customerId]);

        return $stmt->fetchAll();
    }

    public function findById(int $addressId): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, customer_id, label, house_street, barangay_id, city, is_default, created_at
             FROM customer_addresses
             WHERE id = :id
             LIMIT 1'
        );
        $stmt->execute(['id' => $addressId]);
        $address = $stmt->fetch();

        return $address ?: null;
    }

    public function createAddress(array $data): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO customer_addresses (customer_id, label, house_street, barangay_id, city, is_default)
             VALUES (:customer_id, :label, :house_street, :barangay_id, :city, :is_default)'
        );
        $stmt->execute([
            'customer_id' => (int) $data['customer_id'],
            'label' => $data['label'],
            'house_street' => $data['house_street'],
            'barangay_id' => (int) $data['barangay_id'],
            'city' => $data['city'],
            'is_default' => !empty($data['is_default']) ? 1 : 0,
        ]);

        return (int) $this->db->lastInsertId();
    }

    public function updateAddress(int $addressId, array $data): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE customer_addresses
             SET label = :label,
                 house_street = :house_street,
                 barangay_id = :barangay_id,
                 city = :city
             WHERE id = :id'
        );
        $stmt->execute([
            'id' => $addressId,
            'label' => $data['label'],
            'house_street' => $data['house_street'],
            'barangay_id' => (int) $data['barangay_id'],
            'city' => $data['city'],
        ]);

        return $stmt->rowCount() > 0;
    }

    public function deleteAddress(int $addressId): bool
    {
        $stmt = $this->db->prepare('DELETE FROM customer_addresses WHERE id = :id');
        $stmt->execute(['id' => $addressId]);

        return $stmt->rowCount() > 0;
    }

    public function hasLinkedOrders(int $addressId): bool
    {
        $stmt = $this->db->prepare(
            'SELECT id
             FROM orders
             WHERE address_id = :address_id
             LIMIT 1'
        );
        $stmt->execute(['address_id' => $addressId]);

        return (bool) $stmt->fetch();
    }

    public function countByCustomer(int $customerId): int
    {
        $stmt = $this->db->prepare(
            'SELECT COUNT(*) AS total
             FROM customer_addresses
             WHERE customer_id = :customer_id'
        );
        $stmt->execute(['customer_id' => $customerId]);
        $row = $stmt->fetch();

        return (int) ($row['total'] ?? 0);
    }

    public function hasDefaultByCustomer(int $customerId): bool
    {
        $stmt = $this->db->prepare(
            'SELECT id
             FROM customer_addresses
             WHERE customer_id = :customer_id AND is_default = 1
             LIMIT 1'
        );
        $stmt->execute(['customer_id' => $customerId]);

        return (bool) $stmt->fetch();
    }

    public function setDefault(int $addressId): bool
    {
        $this->db->beginTransaction();

        try {
            $ownerStmt = $this->db->prepare(
                'SELECT customer_id
                 FROM customer_addresses
                 WHERE id = :id
                 LIMIT 1
                 FOR UPDATE'
            );
            $ownerStmt->execute(['id' => $addressId]);
            $row = $ownerStmt->fetch();

            if (!$row) {
                $this->db->rollBack();
                return false;
            }

            $customerId = (int) $row['customer_id'];

            $clearStmt = $this->db->prepare(
                'UPDATE customer_addresses
                 SET is_default = 0
                 WHERE customer_id = :customer_id'
            );
            $clearStmt->execute(['customer_id' => $customerId]);

            $setStmt = $this->db->prepare(
                'UPDATE customer_addresses
                 SET is_default = 1
                 WHERE id = :id'
            );
            $setStmt->execute(['id' => $addressId]);

            $this->db->commit();
            return $setStmt->rowCount() > 0;
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $e;
        }
    }
}
