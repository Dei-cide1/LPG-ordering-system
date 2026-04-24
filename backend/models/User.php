<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class User
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, name, email, role, contact_number, availability, reset_required, token_version, status, created_at
             FROM users
             WHERE id = :id
             LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $user = $stmt->fetch();

        return $user ?: null;
    }

    public function findByEmail(string $email): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, name, email, password, role, contact_number, availability, reset_required, token_version, status, created_at
             FROM users
             WHERE email = :email
             LIMIT 1'
        );
        $stmt->execute(['email' => strtolower($email)]);
        $user = $stmt->fetch();

        return $user ?: null;
    }

    public function findByIdWithPassword(int $id): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, name, email, password, role, contact_number, availability, reset_required, token_version, status, created_at
             FROM users
             WHERE id = :id
             LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $user = $stmt->fetch();

        return $user ?: null;
    }

    public function createUser(array $data): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO users (name, email, password, role, contact_number, availability, reset_required, token_version, status)
             VALUES (:name, :email, :password, :role, :contact_number, :availability, :reset_required, :token_version, :status)'
        );

        $stmt->execute([
            'name' => $data['name'],
            'email' => strtolower($data['email']),
            'password' => $data['password'],
            'role' => $data['role'] ?? 'customer',
            'contact_number' => $data['contact_number'] ?? null,
            'availability' => $data['availability'] ?? 'Unavailable',
            'reset_required' => isset($data['reset_required']) ? (int) $data['reset_required'] : 0,
            'token_version' => isset($data['token_version']) ? (int) $data['token_version'] : 0,
            'status' => $data['status'] ?? 'active',
        ]);

        return (int) $this->db->lastInsertId();
    }

    public function listByRole(string $role): array
    {
        $stmt = $this->db->prepare(
            'SELECT id, name, email, role, contact_number, availability, reset_required, token_version, status, created_at
             FROM users
             WHERE role = :role
             ORDER BY id DESC'
        );
        $stmt->execute(['role' => $role]);

        return $stmt->fetchAll();
    }

    public function countByRole(string $role): int
    {
        $stmt = $this->db->prepare(
            'SELECT COUNT(*) AS total
             FROM users
             WHERE role = :role'
        );
        $stmt->execute(['role' => $role]);
        $row = $stmt->fetch();

        return (int) ($row['total'] ?? 0);
    }

    public function getDashboardStaffStatus(): array
    {
        $stmt = $this->db->prepare(
            "SELECT
                u.id,
                u.name,
                u.availability,
                COUNT(o.id) AS active_deliveries_count
             FROM users u
             LEFT JOIN deliveries d ON d.staff_id = u.id
             LEFT JOIN orders o ON o.id = d.order_id
                AND o.status IN ('Assigned', 'Out for Delivery')
             WHERE u.role = 'staff'
             GROUP BY u.id, u.name, u.availability
             ORDER BY u.name ASC, u.id ASC"
        );
        $stmt->execute();

        return $stmt->fetchAll();
    }

    public function updateStatus(int $id, string $status = 'inactive'): bool
    {
        $stmt = $this->db->prepare('UPDATE users SET status = :status WHERE id = :id');
        $stmt->execute([
            'id' => $id,
            'status' => $status,
        ]);

        return $stmt->rowCount() > 0;
    }

    public function updateAvailability(int $id, string $availability): bool
    {
        $stmt = $this->db->prepare('UPDATE users SET availability = :availability WHERE id = :id');
        $stmt->execute([
            'id' => $id,
            'availability' => $availability,
        ]);

        return $stmt->rowCount() > 0;
    }

    public function updateTokenVersion(int $id): bool
    {
        $stmt = $this->db->prepare('UPDATE users SET token_version = token_version + 1 WHERE id = :id');
        $stmt->execute(['id' => $id]);

        return $stmt->rowCount() > 0;
    }

    public function updatePasswordAndInvalidateSessions(int $id, string $passwordHash): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE users
             SET password = :password, reset_required = 0, token_version = token_version + 1
             WHERE id = :id'
        );
        $stmt->execute([
            'id' => $id,
            'password' => $passwordHash,
        ]);

        return $stmt->rowCount() > 0;
    }

    public function updateProfile(int $id, string $name, ?string $contactNumber): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE users
             SET name = :name, contact_number = :contact_number
             WHERE id = :id'
        );
        $stmt->execute([
            'id' => $id,
            'name' => $name,
            'contact_number' => $contactNumber,
        ]);

        return $stmt->rowCount() > 0;
    }
}
