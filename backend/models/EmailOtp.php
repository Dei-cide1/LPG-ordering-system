<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class EmailOtp
{
    public const PURPOSE_REGISTER = 'REGISTER';
    public const PURPOSE_RESET = 'RESET';
    public const PURPOSE_UPDATE_EMAIL = 'UPDATE_EMAIL';

    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function findByEmail(string $email, string $purpose): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT email, purpose, code_hash, expires_at, attempts, requested_at, created_at, updated_at
             FROM email_otps
             WHERE email = :email AND purpose = :purpose
             LIMIT 1'
        );
        $stmt->execute([
            'email' => strtolower($email),
            'purpose' => $purpose,
        ]);
        $row = $stmt->fetch();

        return $row ?: null;
    }

    public function findByEmailForUpdate(string $email, string $purpose): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT email, purpose, code_hash, expires_at, attempts, requested_at, created_at, updated_at
             FROM email_otps
             WHERE email = :email AND purpose = :purpose
             LIMIT 1
             FOR UPDATE'
        );
        $stmt->execute([
            'email' => strtolower($email),
            'purpose' => $purpose,
        ]);
        $row = $stmt->fetch();

        return $row ?: null;
    }

    public function upsert(string $email, string $purpose, string $codeHash, string $expiresAt, string $requestedAt): void
    {
        $stmt = $this->db->prepare(
            'INSERT INTO email_otps (email, purpose, code_hash, expires_at, attempts, requested_at)
             VALUES (:email, :purpose, :code_hash, :expires_at, 0, :requested_at)
             ON DUPLICATE KEY UPDATE
                code_hash = VALUES(code_hash),
                expires_at = VALUES(expires_at),
                attempts = 0,
                requested_at = VALUES(requested_at)'
        );

        $stmt->execute([
            'email' => strtolower($email),
            'purpose' => $purpose,
            'code_hash' => $codeHash,
            'expires_at' => $expiresAt,
            'requested_at' => $requestedAt,
        ]);
    }

    public function incrementAttempts(string $email, string $purpose): int
    {
        $stmt = $this->db->prepare(
            'UPDATE email_otps
             SET attempts = attempts + 1
             WHERE email = :email AND purpose = :purpose'
        );
        $stmt->execute([
            'email' => strtolower($email),
            'purpose' => $purpose,
        ]);

        $row = $this->findByEmail(strtolower($email), $purpose);
        return (int) ($row['attempts'] ?? 0);
    }

    public function deleteByEmail(string $email, string $purpose): void
    {
        $stmt = $this->db->prepare('DELETE FROM email_otps WHERE email = :email AND purpose = :purpose');
        $stmt->execute([
            'email' => strtolower($email),
            'purpose' => $purpose,
        ]);
    }
}
