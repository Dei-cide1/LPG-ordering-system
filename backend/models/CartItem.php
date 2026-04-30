<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class CartItem
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function getByCustomerId(int $customerId): array
    {
        $stmt = $this->db->prepare(
            'SELECT id, customer_id, product_id, quantity, purchase_type, return_empty, added_at
             FROM cart_items
             WHERE customer_id = :customer_id
             ORDER BY id ASC'
        );
        $stmt->execute(['customer_id' => $customerId]);

        return $stmt->fetchAll();
    }

    public function getByCustomerAndProductIds(int $customerId, array $productIds): array
    {
        if ($productIds === []) {
            return [];
        }

        $normalizedIds = array_values(array_unique(array_map('intval', $productIds)));
        $placeholders = implode(', ', array_fill(0, count($normalizedIds), '?'));
        $params = array_merge([$customerId], $normalizedIds);

        $stmt = $this->db->prepare(
            "SELECT id, customer_id, product_id, quantity, purchase_type, return_empty, added_at
             FROM cart_items
             WHERE customer_id = ? AND product_id IN ($placeholders)
             ORDER BY id ASC"
        );
        $stmt->execute($params);

        return $stmt->fetchAll();
    }

    public function getByCustomerAndItemIds(int $customerId, array $itemIds): array
    {
        if ($itemIds === []) {
            return [];
        }

        $normalizedIds = array_values(array_unique(array_map('intval', $itemIds)));
        $placeholders = implode(', ', array_fill(0, count($normalizedIds), '?'));
        $params = array_merge([$customerId], $normalizedIds);

        $stmt = $this->db->prepare(
            "SELECT id, customer_id, product_id, quantity, purchase_type, return_empty, added_at
             FROM cart_items
             WHERE customer_id = ? AND id IN ($placeholders)
             ORDER BY id ASC"
        );
        $stmt->execute($params);

        return $stmt->fetchAll();
    }

    public function getDetailedByCustomerId(int $customerId): array
    {
        $stmt = $this->db->prepare(
            'SELECT ci.id, ci.customer_id, ci.product_id, ci.quantity, ci.purchase_type, ci.return_empty, ci.added_at,
                    p.name AS product_name, p.status AS product_status, p.stock_quantity, p.is_reward,
                    p.price_with_return, p.price_without_return
             FROM cart_items ci
             INNER JOIN products p ON p.id = ci.product_id
             WHERE ci.customer_id = :customer_id
             ORDER BY ci.id ASC'
        );
        $stmt->execute(['customer_id' => $customerId]);

        return $stmt->fetchAll();
    }

    public function findByCustomerAndProduct(int $customerId, int $productId, ?string $purchaseType = null): ?array
    {
        if ($purchaseType !== null) {
            $stmt = $this->db->prepare(
                'SELECT id, customer_id, product_id, quantity, purchase_type, return_empty, added_at
                 FROM cart_items
                 WHERE customer_id = :customer_id AND product_id = :product_id AND purchase_type = :purchase_type
                 LIMIT 1'
            );
            $stmt->execute([
                'customer_id' => $customerId,
                'product_id' => $productId,
                'purchase_type' => $purchaseType,
            ]);
        } else {
            $stmt = $this->db->prepare(
                'SELECT id, customer_id, product_id, quantity, purchase_type, return_empty, added_at
                 FROM cart_items
                 WHERE customer_id = :customer_id AND product_id = :product_id
                 LIMIT 1'
            );
            $stmt->execute([
                'customer_id' => $customerId,
                'product_id' => $productId,
            ]);
        }
        $item = $stmt->fetch();

        return $item ?: null;
    }

    public function findByIdAndCustomer(int $customerId, int $cartItemId): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, customer_id, product_id, quantity, purchase_type, return_empty, added_at
             FROM cart_items
             WHERE customer_id = :customer_id AND id = :id
             LIMIT 1'
        );
        $stmt->execute([
            'customer_id' => $customerId,
            'id' => $cartItemId,
        ]);
        $item = $stmt->fetch();

        return $item ?: null;
    }

    public function createItem(int $customerId, int $productId, int $quantity, string $purchaseType): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO cart_items (customer_id, product_id, quantity, purchase_type, return_empty)
             VALUES (:customer_id, :product_id, :quantity, :purchase_type, :return_empty)'
        );
        $stmt->execute([
            'customer_id' => $customerId,
            'product_id' => $productId,
            'quantity' => $quantity,
            'purchase_type' => $purchaseType,
            'return_empty' => 0,
        ]);

        return (int) $this->db->lastInsertId();
    }

    public function updateItem(int $id, int $quantity, string $purchaseType): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE cart_items
             SET quantity = :quantity, purchase_type = :purchase_type, return_empty = :return_empty
             WHERE id = :id'
        );
        $stmt->execute([
            'id' => $id,
            'quantity' => $quantity,
            'purchase_type' => $purchaseType,
            'return_empty' => 0,
        ]);

        return $stmt->rowCount() > 0;
    }

    public function deleteByCustomerAndProduct(int $customerId, int $productId, ?string $purchaseType = null): bool
    {
        if ($purchaseType !== null) {
            $stmt = $this->db->prepare(
                'DELETE FROM cart_items
                 WHERE customer_id = :customer_id AND product_id = :product_id AND purchase_type = :purchase_type'
            );
            $stmt->execute([
                'customer_id' => $customerId,
                'product_id' => $productId,
                'purchase_type' => $purchaseType,
            ]);
        } else {
            $stmt = $this->db->prepare(
                'DELETE FROM cart_items
                 WHERE customer_id = :customer_id AND product_id = :product_id'
            );
            $stmt->execute([
                'customer_id' => $customerId,
                'product_id' => $productId,
            ]);
        }

        return $stmt->rowCount() > 0;
    }

    public function deleteByCustomerAndId(int $customerId, int $cartItemId): bool
    {
        $stmt = $this->db->prepare(
            'DELETE FROM cart_items
             WHERE customer_id = :customer_id AND id = :id'
        );
        $stmt->execute([
            'customer_id' => $customerId,
            'id' => $cartItemId,
        ]);

        return $stmt->rowCount() > 0;
    }

    public function clearByCustomerId(int $customerId): bool
    {
        $stmt = $this->db->prepare('DELETE FROM cart_items WHERE customer_id = :customer_id');
        $stmt->execute(['customer_id' => $customerId]);

        return $stmt->rowCount() > 0;
    }

    public function updateQuantity(int $id, int $quantity): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE cart_items
             SET quantity = :quantity, return_empty = 0
             WHERE id = :id'
        );
        $stmt->execute([
            'id' => $id,
            'quantity' => $quantity,
        ]);

        return $stmt->rowCount() > 0;
    }

    public function clearByCustomerIdAndProductIds(int $customerId, array $productIds): bool
    {
        if ($productIds === []) {
            return false;
        }

        $normalizedIds = array_values(array_unique(array_map('intval', $productIds)));
        $placeholders = implode(', ', array_fill(0, count($normalizedIds), '?'));
        $params = array_merge([$customerId], $normalizedIds);

        $stmt = $this->db->prepare(
            "DELETE FROM cart_items
             WHERE customer_id = ? AND product_id IN ($placeholders)"
        );
        $stmt->execute($params);

        return $stmt->rowCount() > 0;
    }

    public function clearByCustomerIdAndItemIds(int $customerId, array $itemIds): bool
    {
        if ($itemIds === []) {
            return false;
        }

        $normalizedIds = array_values(array_unique(array_map('intval', $itemIds)));
        $placeholders = implode(', ', array_fill(0, count($normalizedIds), '?'));
        $params = array_merge([$customerId], $normalizedIds);

        $stmt = $this->db->prepare(
            "DELETE FROM cart_items
             WHERE customer_id = ? AND id IN ($placeholders)"
        );
        $stmt->execute($params);

        return $stmt->rowCount() > 0;
    }
}
