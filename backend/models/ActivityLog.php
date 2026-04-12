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

    public function getAll(?int $limit = null, int $offset = 0): array
    {
        $sql =
            'SELECT id, user_id, action, description, reference_id, reference_type, created_at
             FROM activity_logs
             ORDER BY id DESC';
        $stmt = $this->db->prepare($limit !== null ? $sql . ' LIMIT :limit OFFSET :offset' : $sql);
        if ($limit !== null) {
            $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
            $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        }
        $stmt->execute();

        return $stmt->fetchAll();
    }

    public function getFiltered(?int $userId = null, ?string $startDate = null, ?string $endDate = null, ?int $limit = null, int $offset = 0): array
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
        if ($limit !== null) {
            $sql .= ' LIMIT :limit OFFSET :offset';
        }

        $stmt = $this->db->prepare($sql);
        if ($limit !== null) {
            $params['limit'] = $limit;
            $params['offset'] = $offset;
        }
        foreach ($params as $key => $value) {
            $type = in_array($key, ['user_id', 'limit', 'offset'], true) ? PDO::PARAM_INT : PDO::PARAM_STR;
            $stmt->bindValue(':' . $key, $value, $type);
        }
        $stmt->execute();
        return $stmt->fetchAll();
    }

    public function hasRecentAction(int $userId, string $action, string $descriptionNeedle, string $cutoff): bool
    {
        $stmt = $this->db->prepare(
            'SELECT id
             FROM activity_logs
             WHERE user_id = :user_id
               AND action = :action
               AND description LIKE :description
               AND created_at >= :cutoff
             ORDER BY id DESC
             LIMIT 1'
        );
        $stmt->execute([
            'user_id' => $userId,
            'action' => $action,
            'description' => '%' . $descriptionNeedle . '%',
            'cutoff' => $cutoff,
        ]);

        return (bool) $stmt->fetch();
    }
}
