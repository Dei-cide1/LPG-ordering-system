<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class Product
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, name, description, size, price_with_return, price_without_return, stock_quantity, image, status, created_at
             FROM products
             WHERE id = :id
             LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $product = $stmt->fetch();

        return $product ?: null;
    }

    public function getAvailableProducts(): array
    {
        $stmt = $this->db->query(
            "SELECT id, name, description, size, price_with_return, price_without_return, stock_quantity, image, status, created_at
             FROM products
             WHERE status = 'available'
             ORDER BY id DESC"
        );

        return $stmt->fetchAll();
    }

    public function getAll(): array
    {
        $stmt = $this->db->query(
            'SELECT id, name, description, size, price_with_return, price_without_return, stock_quantity, image, status, created_at
             FROM products
             ORDER BY id DESC'
        );

        return $stmt->fetchAll();
    }

    public function create(array $data): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO products (name, description, size, price_with_return, price_without_return, stock_quantity, image, status)
             VALUES (:name, :description, :size, :price_with_return, :price_without_return, :stock_quantity, :image, :status)'
        );

        $stmt->execute([
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'size' => $data['size'] ?? null,
            'price_with_return' => $data['price_with_return'],
            'price_without_return' => $data['price_without_return'],
            'stock_quantity' => (int) ($data['stock_quantity'] ?? 0),
            'image' => $data['image'] ?? null,
            'status' => $data['status'] ?? 'available',
        ]);

        return (int) $this->db->lastInsertId();
    }

    public function updateStock(int $productId, int $stockQuantity): bool
    {
        $stmt = $this->db->prepare('UPDATE products SET stock_quantity = :stock_quantity WHERE id = :id');
        $stmt->execute([
            'id' => $productId,
            'stock_quantity' => $stockQuantity,
        ]);

        return $stmt->rowCount() > 0;
    }

    public function updateStatus(int $productId, string $status): bool
    {
        $stmt = $this->db->prepare('UPDATE products SET status = :status WHERE id = :id');
        $stmt->execute([
            'id' => $productId,
            'status' => $status,
        ]);

        return $stmt->rowCount() > 0;
    }

    public function updateProduct(int $productId, array $data): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE products
             SET name = :name,
                 description = :description,
                 size = :size,
                 price_with_return = :price_with_return,
                 price_without_return = :price_without_return,
                 stock_quantity = :stock_quantity,
                 status = :status
             WHERE id = :id'
        );
        $stmt->execute([
            'id' => $productId,
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'size' => $data['size'] ?? null,
            'price_with_return' => $data['price_with_return'],
            'price_without_return' => $data['price_without_return'],
            'stock_quantity' => $data['stock_quantity'],
            'status' => $data['status'],
        ]);

        return $stmt->rowCount() > 0;
    }

    public function updateImage(int $productId, string $imagePath): bool
    {
        $stmt = $this->db->prepare('UPDATE products SET image = :image WHERE id = :id');
        $stmt->execute([
            'id' => $productId,
            'image' => $imagePath,
        ]);

        return $stmt->rowCount() > 0;
    }
}
