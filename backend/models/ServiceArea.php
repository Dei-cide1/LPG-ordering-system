<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class ServiceArea
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function getActiveBarangays(): array
    {
        $stmt = $this->db->query(
            "SELECT id, barangay_name, city, status
             FROM service_areas
             WHERE status = 'active'
             ORDER BY city ASC, barangay_name ASC"
        );

        return $stmt->fetchAll();
    }

    public function getActiveAreas(): array
    {
        $stmt = $this->db->query(
            "SELECT id, barangay_name, city
             FROM service_areas
             WHERE status = 'active'
             ORDER BY barangay_name ASC"
        );

        return $stmt->fetchAll();
    }

    public function validateBarangay(int $id): bool
    {
        $stmt = $this->db->prepare(
            "SELECT id
             FROM service_areas
             WHERE id = :id AND status = 'active'
             LIMIT 1"
        );
        $stmt->execute(['id' => $id]);

        return (bool) $stmt->fetch();
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare(
            "SELECT id, barangay_name, city, status
             FROM service_areas
             WHERE id = :id
             LIMIT 1"
        );
        $stmt->execute(['id' => $id]);
        $area = $stmt->fetch();

        return $area ?: null;
    }

    public function findByBarangayAndCity(string $barangayName, string $city, ?int $excludeId = null): ?array
    {
        $sql = "SELECT id, barangay_name, city, status
                FROM service_areas
                WHERE barangay_name = :barangay_name
                  AND city = :city";

        $params = [
            'barangay_name' => $barangayName,
            'city' => $city,
        ];

        if ($excludeId !== null && $excludeId > 0) {
            $sql .= " AND id <> :exclude_id";
            $params['exclude_id'] = $excludeId;
        }

        $sql .= " LIMIT 1";

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        $area = $stmt->fetch();

        return $area ?: null;
    }

    public function getAll(): array
    {
        $stmt = $this->db->query(
            "SELECT id, barangay_name, city, status
             FROM service_areas
             ORDER BY city ASC, barangay_name ASC, id ASC"
        );

        return $stmt->fetchAll();
    }

    public function create(string $barangayName, string $city, string $status): int
    {
        $stmt = $this->db->prepare(
            "INSERT INTO service_areas (barangay_name, city, status)
             VALUES (:barangay_name, :city, :status)"
        );
        $stmt->execute([
            'barangay_name' => $barangayName,
            'city' => $city,
            'status' => $status,
        ]);

        return (int) $this->db->lastInsertId();
    }

    public function update(int $id, string $barangayName, string $city, string $status): bool
    {
        $stmt = $this->db->prepare(
            "UPDATE service_areas
             SET barangay_name = :barangay_name,
                 city = :city,
                 status = :status
             WHERE id = :id"
        );
        $stmt->execute([
            'id' => $id,
            'barangay_name' => $barangayName,
            'city' => $city,
            'status' => $status,
        ]);

        return $stmt->rowCount() > 0;
    }

    public function updateStatus(int $id, string $status): bool
    {
        $stmt = $this->db->prepare(
            "UPDATE service_areas
             SET status = :status
             WHERE id = :id"
        );
        $stmt->execute([
            'id' => $id,
            'status' => $status,
        ]);

        return $stmt->rowCount() > 0;
    }
}
