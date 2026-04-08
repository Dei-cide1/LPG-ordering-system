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

    public function getFiltered(?int $userId = null, ?string $startDate = null, ?string $endDate = null): array
    {
        $sql = 'SELECT id, user_id, action, description, reference_id, reference_type, created_at
                FROM activity_logs';
        $params = [];
        $clauses = [];

        if ($userId !== null) {
            $clauses[] = 'user_id = :user_id';
            $params['user_id'] = $userId;
        }

        if ($startDate !== null && $startDate !== '') {
            $clauses[] = 'created_at >= :start_date';
            $params['start_date'] = $startDate . ' 00:00:00';
        }

        if ($endDate !== null && $endDate !== '') {
            $clauses[] = 'created_at <= :end_date';
            $params['end_date'] = $endDate . ' 23:59:59';
        }

        if ($clauses !== []) {
            $sql .= ' WHERE ' . implode(' AND ', $clauses);
        }

        $sql .= ' ORDER BY id DESC';

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }
}
