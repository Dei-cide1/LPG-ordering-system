<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

class DatabaseBackupService
{
    private const ALLOWED_FORMATS = ['sql', 'json', 'csv'];

    private PDO $db;

    public function __construct(?PDO $db = null)
    {
        $this->db = $db ?? Database::getConnection();
    }

    public function getBackupMetadata(string $format = 'sql'): array
    {
        $normalizedFormat = $this->normalizeFormat($format);
        $databaseName = $this->resolveDatabaseName();
        $timestamp = (new DateTimeImmutable('now'))->format('Ymd-His');

        return match ($normalizedFormat) {
            'sql' => [
                'filename' => sprintf('%s-backup-%s.sql', $databaseName, $timestamp),
                'content_type' => 'application/sql; charset=utf-8',
            ],
            'json' => [
                'filename' => sprintf('%s-backup-%s.json', $databaseName, $timestamp),
                'content_type' => 'application/json; charset=utf-8',
            ],
            'csv' => [
                'filename' => sprintf('%s-backup-%s.csv', $databaseName, $timestamp),
                'content_type' => 'text/csv; charset=utf-8',
            ],
        };
    }

    public function streamBackup(string $format, callable $write): void
    {
        $normalizedFormat = $this->normalizeFormat($format);

        $this->db->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        $this->db->beginTransaction();

        try {
            match ($normalizedFormat) {
                'sql' => $this->streamSqlBackup($write),
                'json' => $this->streamJsonBackup($write),
                'csv' => $this->streamCsvBackup($write),
            };

            $this->db->commit();
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $error;
        }
    }

    private function normalizeFormat(string $format): string
    {
        $normalizedFormat = strtolower(trim($format));
        if (!in_array($normalizedFormat, self::ALLOWED_FORMATS, true)) {
            throw new InvalidArgumentException('Invalid backup format. Allowed: sql, json, csv.');
        }

        return $normalizedFormat;
    }

    private function streamSqlBackup(callable $write): void
    {
        $databaseName = $this->resolveDatabaseName();
        $tables = $this->listTables();

        $write('-- AJ Trading LPG database backup' . "\n");
        $write('-- Generated at ' . (new DateTimeImmutable('now'))->format('Y-m-d H:i:s') . "\n");
        $write('-- Database: ' . $databaseName . "\n\n");
        $write("SET FOREIGN_KEY_CHECKS = 0;\n\n");

        foreach ($tables as $table) {
            $write("--\n");
            $write('-- Structure for table `' . $table . "`\n");
            $write("--\n");
            $write('DROP TABLE IF EXISTS `' . $table . "`;\n");
            $write($this->getCreateTableStatement($table) . ";\n\n");

            $statement = $this->createTableSelectStatement($table);
            $hasRows = false;

            while (($row = $statement->fetch(PDO::FETCH_ASSOC)) !== false) {
                if (!$hasRows) {
                    $write("--\n");
                    $write('-- Data for table `' . $table . "`\n");
                    $write("--\n");
                    $hasRows = true;
                }

                $columns = array_map(
                    static fn(string $column): string => '`' . str_replace('`', '``', $column) . '`',
                    array_keys($row)
                );
                $values = array_map(fn(mixed $value): string => $this->formatSqlValue($value), array_values($row));

                $write('INSERT INTO `' . $table . '` (' . implode(', ', $columns) . ') VALUES (' . implode(', ', $values) . ");\n");
            }

            if ($hasRows) {
                $write("\n");
            }
        }

        $write("SET FOREIGN_KEY_CHECKS = 1;\n");
    }

    private function streamJsonBackup(callable $write): void
    {
        $databaseName = $this->resolveDatabaseName();
        $tables = $this->listTables();

        $write("{\n");
        $write('  "database": ' . json_encode($databaseName, JSON_UNESCAPED_SLASHES) . ",\n");
        $write('  "generated_at": ' . json_encode((new DateTimeImmutable('now'))->format(DATE_ATOM), JSON_UNESCAPED_SLASHES) . ",\n");
        $write("  \"tables\": {\n");

        $tableCount = count($tables);
        foreach ($tables as $tableIndex => $table) {
            $write('    ' . json_encode($table, JSON_UNESCAPED_SLASHES) . ": {\n");
            $write('      "create_table": ' . json_encode($this->getCreateTableStatement($table), JSON_UNESCAPED_SLASHES) . ",\n");
            $write("      \"rows\": [\n");

            $statement = $this->createTableSelectStatement($table);
            $first = true;
            while (($row = $statement->fetch(PDO::FETCH_ASSOC)) !== false) {
                if (!$first) {
                    $write(",\n");
                }
                $write('        ' . json_encode($row, JSON_UNESCAPED_SLASHES));
                $first = false;
            }
            if (!$first) {
                $write("\n");
            }

            $write("      ]\n");
            $write($tableIndex === $tableCount - 1 ? "    }\n" : "    },\n");
        }

        $write("  }\n");
        $write("}\n");
    }

    private function streamCsvBackup(callable $write): void
    {
        $tables = $this->listTables();

        foreach ($tables as $index => $table) {
            if ($index > 0) {
                $write("\n\n");
            }

            $write('# table,' . $this->escapeCsvValue($table) . "\n");
            $statement = $this->createTableSelectStatement($table);
            $firstRow = $statement->fetch(PDO::FETCH_ASSOC);

            if ($firstRow === false) {
                $write("# empty\n");
                continue;
            }

            $headers = array_keys($firstRow);
            $write(implode(',', array_map([$this, 'escapeCsvValue'], $headers)) . "\n");
            $write(implode(',', array_map([$this, 'escapeCsvValue'], array_values($firstRow))) . "\n");

            while (($row = $statement->fetch(PDO::FETCH_ASSOC)) !== false) {
                $write(implode(',', array_map([$this, 'escapeCsvValue'], array_values($row))) . "\n");
            }
        }
    }

    private function resolveDatabaseName(): string
    {
        $statement = $this->db->query('SELECT DATABASE() AS database_name');
        $row = $statement->fetch();
        $name = trim((string) ($row['database_name'] ?? 'database'));

        return $name !== '' ? $name : 'database';
    }

    private function listTables(): array
    {
        $statement = $this->db->query('SHOW TABLES');
        $rows = $statement->fetchAll(PDO::FETCH_NUM);

        return array_values(array_map(
            static fn(array $row): string => (string) ($row[0] ?? ''),
            array_filter($rows, static fn(array $row): bool => isset($row[0]) && trim((string) $row[0]) !== '')
        ));
    }

    private function getCreateTableStatement(string $table): string
    {
        $statement = $this->db->query('SHOW CREATE TABLE `' . str_replace('`', '``', $table) . '`');
        $row = $statement->fetch(PDO::FETCH_ASSOC);

        if (!is_array($row) || !isset($row['Create Table'])) {
            throw new RuntimeException('Unable to read schema for table ' . $table . '.');
        }

        return (string) $row['Create Table'];
    }

    private function createTableSelectStatement(string $table): PDOStatement
    {
        return $this->db->query('SELECT * FROM `' . str_replace('`', '``', $table) . '`');
    }

    private function formatSqlValue(mixed $value): string
    {
        if ($value === null) {
            return 'NULL';
        }

        if (is_int($value) || is_float($value)) {
            return (string) $value;
        }

        return $this->db->quote((string) $value);
    }

    private function escapeCsvValue(mixed $value): string
    {
        if ($value === null) {
            return '""';
        }

        return '"' . str_replace('"', '""', (string) $value) . '"';
    }
}
