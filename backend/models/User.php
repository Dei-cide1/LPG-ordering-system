<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/StaffProfile.php';

class User
{
    private PDO $db;
    private StaffProfile $staffProfileModel;

    public function __construct()
    {
        $this->db = Database::getConnection();
        $this->staffProfileModel = new StaffProfile();
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare(
            $this->baseSelectSql() . '
             WHERE u.id = :id
             LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $user = $stmt->fetch();

        return $user ?: null;
    }

    public function findByEmail(string $email): ?array
    {
        $stmt = $this->db->prepare(
            $this->baseSelectSql(true) . '
             WHERE u.email = :email
             LIMIT 1'
        );
        $stmt->execute(['email' => strtolower($email)]);
        $user = $stmt->fetch();

        return $user ?: null;
    }

    public function findByIdWithPassword(int $id): ?array
    {
        $stmt = $this->db->prepare(
            $this->baseSelectSql(true) . '
             WHERE u.id = :id
             LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $user = $stmt->fetch();

        return $user ?: null;
    }

    public function createUser(array $data): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO users (first_name, middle_name, last_name, email, password, role, contact_number, reset_required, token_version, status)
             VALUES (:first_name, :middle_name, :last_name, :email, :password, :role, :contact_number, :reset_required, :token_version, :status)'
        );

        $stmt->execute([
            'first_name' => $data['first_name'],
            'middle_name' => $data['middle_name'] ?? null,
            'last_name' => $data['last_name'],
            'email' => strtolower($data['email']),
            'password' => $data['password'],
            'role' => $data['role'] ?? 'customer',
            'contact_number' => $data['contact_number'] ?? null,
            'reset_required' => isset($data['reset_required']) ? (int) $data['reset_required'] : 0,
            'token_version' => isset($data['token_version']) ? (int) $data['token_version'] : 0,
            'status' => $data['status'] ?? 'active',
        ]);

        $userId = (int) $this->db->lastInsertId();
        if (($data['role'] ?? 'customer') === 'staff') {
            $this->staffProfileModel->create($userId, $data['availability'] ?? 'Unavailable');
        }

        return $userId;
    }

    public function listByRole(string $role): array
    {
        $stmt = $this->db->prepare(
            $this->baseSelectSql() . '
             WHERE u.role = :role
             ORDER BY u.id DESC'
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
                TRIM(CONCAT_WS(' ', u.first_name, NULLIF(u.middle_name, ''), u.last_name)) AS name,
                COALESCE(sp.availability, 'Unavailable') AS availability,
                COUNT(o.id) AS active_deliveries_count
             FROM users u
             LEFT JOIN staff_profiles sp ON sp.user_id = u.id
             LEFT JOIN deliveries d ON d.staff_id = u.id
             LEFT JOIN orders o ON o.id = d.order_id
                AND o.status IN ('Assigned', 'Out for Delivery')
             WHERE u.role = 'staff'
             GROUP BY u.id, u.first_name, u.middle_name, u.last_name, sp.availability
             ORDER BY name ASC, u.id ASC"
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
        return $this->staffProfileModel->updateAvailability($id, $availability);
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

    public function updateProfile(int $id, string $firstName, ?string $middleName, string $lastName, ?string $contactNumber): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE users
             SET first_name = :first_name,
                 middle_name = :middle_name,
                 last_name = :last_name,
                 contact_number = :contact_number
             WHERE id = :id'
        );
        $stmt->execute([
            'id' => $id,
            'first_name' => $firstName,
            'middle_name' => $middleName,
            'last_name' => $lastName,
            'contact_number' => $contactNumber,
        ]);

        return $stmt->rowCount() > 0;
    }

    public function updateEmail(int $id, string $newEmail): bool
    {
        $stmt = $this->db->prepare(
            'UPDATE users
             SET email = :email, token_version = token_version + 1
             WHERE id = :id'
        );
        $stmt->execute([
            'id' => $id,
            'email' => strtolower($newEmail),
        ]);

        return $stmt->rowCount() > 0;
    }

    private function baseSelectSql(bool $includePassword = false): string
    {
        return 'SELECT
                    u.id,
                    u.first_name,
                    u.middle_name,
                    u.last_name,
                    TRIM(CONCAT_WS(\' \', u.first_name, NULLIF(u.middle_name, \'\'), u.last_name)) AS name,
                    u.email,
                    ' . ($includePassword ? 'u.password,' : '') . '
                    u.role,
                    u.contact_number,
                    CASE
                        WHEN u.role = \'staff\' THEN COALESCE(sp.availability, \'Unavailable\')
                        ELSE NULL
                    END AS availability,
                    u.reset_required,
                    u.token_version,
                    u.status,
                    u.created_at
                FROM users u
                LEFT JOIN staff_profiles sp ON sp.user_id = u.id';
    }
}
