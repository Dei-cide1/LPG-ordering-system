<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class PasswordReset
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function createPending(int $userId): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO password_resets (user_id, status)
             VALUES (:user_id, :status)'
        );
        $stmt->execute([
            'user_id' => $userId,
            'status' => 'Pending',
        ]);

        return (int) $this->db->lastInsertId();
    }

    public function findByIdForUpdate(int $id): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, user_id, status, created_at
             FROM password_resets
             WHERE id = :id
             LIMIT 1
             FOR UPDATE'
        );
        $stmt->execute(['id' => $id]);
        $reset = $stmt->fetch();

        return $reset ?: null;
    }

    public function updateStatus(int $id, string $status): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE password_resets
             SET status = :status
             WHERE id = :id'
        );
        $stmt->execute([
            'id' => $id,
            'status' => $status,
        ]);

        return $stmt->rowCount() > 0;
    }
}
