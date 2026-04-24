<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class Setting
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function getAll(): array
    {
        $stmt = $this->db->query(
            'SELECT `key`, `value`, updated_at
             FROM settings
             ORDER BY `key` ASC'
        );

        return $stmt->fetchAll();
    }

    public function upsertMany(array $valuesByKey): void
    {
        if ($valuesByKey === []) {
            return;
        }

        $stmt = $this->db->prepare(
            'INSERT INTO settings (`key`, `value`, updated_at)
             VALUES (:key, :value, NOW())
             ON DUPLICATE KEY UPDATE
                `value` = VALUES(`value`),
                updated_at = NOW()'
        );

        foreach ($valuesByKey as $key => $value) {
            $stmt->execute([
                'key' => (string) $key,
                'value' => (string) $value,
            ]);
        }
    }
}
