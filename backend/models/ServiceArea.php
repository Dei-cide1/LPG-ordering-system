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
}
