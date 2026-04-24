<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class EmailOtp
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function findByEmail(string $email): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT email, code_hash, expires_at, attempts, requested_at, created_at, updated_at
             FROM email_otps
             WHERE email = :email
             LIMIT 1'
        );
        $stmt->execute(['email' => strtolower($email)]);
        $row = $stmt->fetch();

        return $row ?: null;
    }

    public function findByEmailForUpdate(string $email): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT email, code_hash, expires_at, attempts, requested_at, created_at, updated_at
             FROM email_otps
             WHERE email = :email
             LIMIT 1
             FOR UPDATE'
        );
        $stmt->execute(['email' => strtolower($email)]);
        $row = $stmt->fetch();

        return $row ?: null;
    }

    public function upsert(string $email, string $codeHash, string $expiresAt, string $requestedAt): void
    {
        $stmt = $this->db->prepare(
            'INSERT INTO email_otps (email, code_hash, expires_at, attempts, requested_at)
             VALUES (:email, :code_hash, :expires_at, 0, :requested_at)
             ON DUPLICATE KEY UPDATE
                code_hash = VALUES(code_hash),
                expires_at = VALUES(expires_at),
                attempts = 0,
                requested_at = VALUES(requested_at)'
        );

        $stmt->execute([
            'email' => strtolower($email),
            'code_hash' => $codeHash,
            'expires_at' => $expiresAt,
            'requested_at' => $requestedAt,
        ]);
    }

    public function incrementAttempts(string $email): int
    {
        $stmt = $this->db->prepare(
            'UPDATE email_otps
             SET attempts = attempts + 1
             WHERE email = :email'
        );
        $stmt->execute(['email' => strtolower($email)]);

        $row = $this->findByEmail(strtolower($email));
        return (int) ($row['attempts'] ?? 0);
    }

    public function deleteByEmail(string $email): void
    {
        $stmt = $this->db->prepare('DELETE FROM email_otps WHERE email = :email');
        $stmt->execute(['email' => strtolower($email)]);
    }
}
