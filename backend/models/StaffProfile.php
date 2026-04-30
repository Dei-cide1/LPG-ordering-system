<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class StaffProfile
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function create(int $userId, string $availability = 'Unavailable'): void
    {
        $stmt = $this->db->prepare(
            'INSERT INTO staff_profiles (user_id, availability)
             VALUES (:user_id, :availability)'
        );
        $stmt->execute([
            'user_id' => $userId,
            'availability' => $availability,
        ]);
    }

    public function updateAvailability(int $userId, string $availability): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE staff_profiles
             SET availability = :availability
             WHERE user_id = :user_id'
        );
        $stmt->execute([
            'user_id' => $userId,
            'availability' => $availability,
        ]);

        return $stmt->rowCount() > 0;
    }

    public function findByUserId(int $userId): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT user_id, availability
             FROM staff_profiles
             WHERE user_id = :user_id
             LIMIT 1'
        );
        $stmt->execute(['user_id' => $userId]);
        $profile = $stmt->fetch();

        return $profile ?: null;
    }
}
