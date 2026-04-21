<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/constants.php';

class Database
{
    private static ?PDO $connection = null;

    private static function resolveMysqlTimezoneOffset(): string
    {
        try {
            $timezone = new DateTimeZone(APP_TIMEZONE);
            $now = new DateTimeImmutable('now', $timezone);
            $offsetSeconds = $timezone->getOffset($now);
        } catch (Throwable $error) {
            $offsetSeconds = 0;
        }

        $sign = $offsetSeconds < 0 ? '-' : '+';
        $absoluteSeconds = abs($offsetSeconds);
        $hours = intdiv($absoluteSeconds, 3600);
        $minutes = intdiv($absoluteSeconds % 3600, 60);

        return sprintf('%s%02d:%02d', $sign, $hours, $minutes);
    }

    public static function getConnection(): PDO
    {
        if (self::$connection instanceof PDO) {
            return self::$connection;
        }

        load_env_file(null, true);

        $host = env_value('DB_HOST', 'localhost');
        $port = env_value('DB_PORT', '3306');
        $name = env_value('DB_NAME', 'aj_trading');
        $user = env_value('DB_USER', 'root');
        $pass = env_value('DB_PASS', '');

        if (trim($user) === '') {
            throw new RuntimeException('Database user is not configured.');
        }

        $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $host, $port, $name);

        self::$connection = new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        self::$connection->exec("SET time_zone = '" . self::resolveMysqlTimezoneOffset() . "'");

        return self::$connection;
    }
}
