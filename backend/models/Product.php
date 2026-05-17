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

    public static function isRewardRecord(array $product): bool
    {
        return !empty($product['is_reward']);
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, name, description, size, price_with_return, price_without_return,
                    stock_quantity, empty_stock_quantity, image, is_reward, status, created_at
             FROM products
             WHERE id = :id
             LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $product = $stmt->fetch();

        return $product ?: null;
    }

    public function findByIdForUpdate(int $id): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, name, description, size, price_with_return, price_without_return,
                    stock_quantity, empty_stock_quantity, image, is_reward, status, created_at
             FROM products
             WHERE id = :id
             LIMIT 1
             FOR UPDATE'
        );
        $stmt->execute(['id' => $id]);
        $product = $stmt->fetch();

        return $product ?: null;
    }

    public function findByName(string $name): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, name, description, size, price_with_return, price_without_return,
                    stock_quantity, empty_stock_quantity, image, is_reward, status, created_at
             FROM products
             WHERE name = :name
             LIMIT 1'
        );
        $stmt->execute(['name' => $name]);
        $product = $stmt->fetch();

        return $product ?: null;
    }

    public function getByIds(array $ids, bool $forUpdate = false): array
    {
        $normalized = array_values(array_unique(array_map('intval', $ids)));
        $normalized = array_values(array_filter($normalized, static fn(int $id): bool => $id > 0));

        if ($normalized === []) {
            return [];
        }

        $placeholders = implode(', ', array_fill(0, count($normalized), '?'));
        $sql =
            "SELECT id, name, description, size, price_with_return, price_without_return,
                    stock_quantity, empty_stock_quantity, image, is_reward, status, created_at
             FROM products
             WHERE id IN ($placeholders)
             ORDER BY id ASC";

        if ($forUpdate) {
            $sql .= ' FOR UPDATE';
        }

        $stmt = $this->db->prepare($sql);
        $stmt->execute($normalized);

        return $stmt->fetchAll();
    }

    public function getAvailableProducts(?int $limit = null, int $offset = 0): array
    {
        $sql =
            "SELECT id, name, description, size, price_with_return, price_without_return,
                    stock_quantity, empty_stock_quantity, image, is_reward, status, created_at
             FROM products
             WHERE status = 'available'
               AND is_reward = 0
             ORDER BY CASE WHEN stock_quantity > 0 THEN 1 ELSE 0 END DESC, id DESC";
        $params = [];

        if ($limit !== null) {
            $sql .= ' LIMIT :limit OFFSET :offset';
            $params = ['limit' => $limit, 'offset' => $offset];
        }

        $stmt = $this->db->prepare($sql);
        foreach ($params as $key => $value) {
            $stmt->bindValue(':' . $key, $value, PDO::PARAM_INT);
        }
        $stmt->execute();

        return $stmt->fetchAll();
    }

    public function getAvailableRewardProducts(?int $limit = null, int $offset = 0): array
    {
        $sql =
            "SELECT id, name, description, size, price_with_return, price_without_return,
                    stock_quantity, empty_stock_quantity, image, is_reward, status, created_at
             FROM products
             WHERE status = 'available'
               AND is_reward = 1
             ORDER BY CASE WHEN stock_quantity > 0 THEN 1 ELSE 0 END DESC, id DESC";
        $params = [];

        if ($limit !== null) {
            $sql .= ' LIMIT :limit OFFSET :offset';
            $params = ['limit' => $limit, 'offset' => $offset];
        }

        $stmt = $this->db->prepare($sql);
        foreach ($params as $key => $value) {
            $stmt->bindValue(':' . $key, $value, PDO::PARAM_INT);
        }
        $stmt->execute();

        return $stmt->fetchAll();
    }

    public function getAll(?int $limit = null, int $offset = 0): array
    {
        $sql =
            'SELECT id, name, description, size, price_with_return, price_without_return,
                    stock_quantity, empty_stock_quantity, image, is_reward, status, created_at
             FROM products
             ORDER BY CASE WHEN stock_quantity > 0 THEN 1 ELSE 0 END DESC, id DESC';
        $params = [];

        if ($limit !== null) {
            $sql .= ' LIMIT :limit OFFSET :offset';
            $params = ['limit' => $limit, 'offset' => $offset];
        }

        $stmt = $this->db->prepare($sql);
        foreach ($params as $key => $value) {
            $stmt->bindValue(':' . $key, $value, PDO::PARAM_INT);
        }
        $stmt->execute();

        return $stmt->fetchAll();
    }

    public function countAll(): int
    {
        $stmt = $this->db->query('SELECT COUNT(*) AS total FROM products');
        $row = $stmt->fetch();

        return (int) ($row['total'] ?? 0);
    }

    public function getLowStockProducts(int $threshold, int $limit = 5): array
    {
        $normalizedThreshold = max(0, $threshold);
        $normalizedLimit = max(1, min($limit, 10));
        $stmt = $this->db->prepare(
            'SELECT id, name, stock_quantity
             FROM products
             WHERE stock_quantity <= :threshold
             ORDER BY stock_quantity ASC, id ASC
             LIMIT :limit'
        );
        $stmt->bindValue(':threshold', $normalizedThreshold, PDO::PARAM_INT);
        $stmt->bindValue(':limit', $normalizedLimit, PDO::PARAM_INT);
        $stmt->execute();

        return $stmt->fetchAll();
    }

    public function create(array $data): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO products (name, description, size, price_with_return, price_without_return, stock_quantity, image, is_reward, status)
             VALUES (:name, :description, :size, :price_with_return, :price_without_return, :stock_quantity, :image, :is_reward, :status)'
        );

        $stmt->execute([
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'size' => $data['size'] ?? null,
            'price_with_return' => $data['price_with_return'],
            'price_without_return' => $data['price_without_return'],
            'stock_quantity' => (int) ($data['stock_quantity'] ?? 0),
            'image' => $data['image'] ?? null,
            'is_reward' => !empty($data['is_reward']) ? 1 : 0,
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

    public function decrementStock(int $productId, int $quantity): bool
    {
        $stmt = $this->db->prepare(
            "UPDATE products
             SET stock_quantity = stock_quantity - :decrement_quantity
             WHERE id = :id
               AND status = 'available'
               AND stock_quantity >= :required_quantity"
        );
        $stmt->execute([
            'id' => $productId,
            'decrement_quantity' => $quantity,
            'required_quantity' => $quantity,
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
                 image = :image,
                 is_reward = :is_reward,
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
            'image' => $data['image'] ?? null,
            'is_reward' => !empty($data['is_reward']) ? 1 : 0,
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

    /**
     * Atomically increments empty_stock_quantity by $quantity.
     * Called by DeliveryService after a completed EXCHANGE delivery.
     * Must only be called inside an active DB transaction.
     */
    public function incrementEmptyStock(int $productId, int $quantity): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE products
             SET empty_stock_quantity = empty_stock_quantity + :qty
             WHERE id = :id'
        );
        $stmt->execute(['id' => $productId, 'qty' => $quantity]);

        return $stmt->rowCount() > 0;
    }

    /**
     * Converts $quantity empty cylinders into filled cylinders atomically.
     * Guards with empty_stock_quantity >= :qty so the column never goes negative.
     * Returns false (0 rows affected) when empty stock is insufficient.
     * Called exclusively by RestockService inside its own transaction.
     */
    public function restockFromEmpty(int $productId, int $quantity): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE products
             SET empty_stock_quantity = empty_stock_quantity - :qty1,
                 stock_quantity       = stock_quantity + :qty2
             WHERE id = :id
               AND empty_stock_quantity >= :qty3'
        );
        $stmt->execute([
            'id' => $productId,
            'qty1' => $quantity,
            'qty2' => $quantity,
            'qty3' => $quantity
        ]);

        return $stmt->rowCount() > 0;
    }
}
