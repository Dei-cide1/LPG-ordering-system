<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class ActivityLog
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function insertLog(string $action, string $description, int $userId): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO activity_logs (user_id, action, description)
             VALUES (:user_id, :action, :description)'
        );
        $stmt->execute([
            'user_id' => $userId,
            'action' => $action,
            'description' => $description,
        ]);

        return (int) $this->db->lastInsertId();
    }

    public function getAll(): array
    {
        $stmt = $this->db->query(
            'SELECT id, user_id, action, description, reference_id, reference_type, created_at
             FROM activity_logs
             ORDER BY id DESC'
        );

        return $stmt->fetchAll();
    }
}
