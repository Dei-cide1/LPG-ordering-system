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

    public function insertLog(string $action, string $description, ?int $userId): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO activity_logs (user_id, action, description)
             VALUES (:user_id, :action, :description)'
        );
        $stmt->execute([
            'user_id'     => $userId,
            'action'      => $action,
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
        return $this->getFilteredWithReferenceType($userId, $startDate, $endDate, null, null, null, $limit, $offset);
    }

    public function countFilteredAdvanced(
        ?int $userId = null,
        ?string $startDate = null,
        ?string $endDate = null,
        ?string $action = null,
        ?string $query = null,
        ?string $referenceType = null
    ): int {
        $filterState = $this->buildFilterState($userId, $startDate, $endDate, $action, $query, $referenceType);
        $stmt = $this->db->prepare(
            'SELECT COUNT(*) FROM activity_logs' . $filterState['whereSql']
        );

        foreach ($filterState['params'] as $key => $value) {
            $type = $key === 'user_id' ? PDO::PARAM_INT : PDO::PARAM_STR;
            $stmt->bindValue(':' . $key, $value, $type);
        }

        $stmt->execute();
        return (int) $stmt->fetchColumn();
    }

    public function getFilteredWithReferenceType(
        ?int $userId = null,
        ?string $startDate = null,
        ?string $endDate = null,
        ?string $action = null,
        ?string $query = null,
        ?string $referenceType = null,
        ?int $limit = null,
        int $offset = 0
    ): array {
        $filterState = $this->buildFilterState($userId, $startDate, $endDate, $action, $query, $referenceType);
        $sql = 'SELECT id, user_id, action, description, reference_id, reference_type, created_at
                FROM activity_logs' . $filterState['whereSql'] . '
                ORDER BY created_at DESC, id DESC';

        if ($limit !== null) {
            $sql .= ' LIMIT :limit OFFSET :offset';
        }

        $stmt = $this->db->prepare($sql);
        if ($limit !== null) {
            $filterState['params']['limit'] = $limit;
            $filterState['params']['offset'] = $offset;
        }

        foreach ($filterState['params'] as $key => $value) {
            $type = in_array($key, ['user_id', 'limit', 'offset'], true) ? PDO::PARAM_INT : PDO::PARAM_STR;
            $stmt->bindValue(':' . $key, $value, $type);
        }

        $stmt->execute();
        return $stmt->fetchAll();
    }

    private function buildFilterState(
        ?int $userId,
        ?string $startDate,
        ?string $endDate,
        ?string $action,
        ?string $query,
        ?string $referenceType
    ): array {
        $params = [];
        $clauses = [];

        if ($userId !== null) {
            $clauses[] = 'user_id = :user_id';
            $params['user_id'] = $userId;
        }

        if ($startDate !== null && $startDate !== '') {
            $clauses[] = 'DATE(created_at) >= :start_date';
            $params['start_date'] = $startDate;
        }

        if ($endDate !== null && $endDate !== '') {
            $clauses[] = 'DATE(created_at) <= :end_date';
            $params['end_date'] = $endDate;
        }

        if ($action !== null && $action !== '') {
            $clauses[] = 'action = :action';
            $params['action'] = $action;
        }

        if ($referenceType !== null && $referenceType !== '') {
            $clauses[] = 'reference_type = :reference_type';
            $params['reference_type'] = $referenceType;
        }

        if ($query !== null && $query !== '') {
            $clauses[] = '(description LIKE :query_description OR action LIKE :query_action)';
            $params['query_description'] = '%' . $query . '%';
            $params['query_action'] = '%' . $query . '%';
        }

        return [
            'whereSql' => $clauses === [] ? '' : (' WHERE ' . implode(' AND ', $clauses)),
            'params' => $params,
        ];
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
