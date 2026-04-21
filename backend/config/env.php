<?php

declare(strict_types=1);

if (!function_exists('load_env_file')) {
    function load_env_file(?string $path = null, bool $overwrite = false): void
    {
        $envPath = $path ?: dirname(__DIR__) . '/.env';

        if (!is_file($envPath) || !is_readable($envPath)) {
            return;
        }

        $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if ($lines === false) {
            return;
        }

        foreach ($lines as $line) {
            $trimmed = trim($line);

            if ($trimmed === '' || str_starts_with($trimmed, '#')) {
                continue;
            }

            $parts = explode('=', $trimmed, 2);
            if (count($parts) !== 2) {
                continue;
            }

            $key = trim($parts[0]);
            $value = trim($parts[1]);

            if ($key === '') {
                continue;
            }

            if (
                (str_starts_with($value, '"') && str_ends_with($value, '"')) ||
                (str_starts_with($value, '\'') && str_ends_with($value, '\''))
            ) {
                $value = substr($value, 1, -1);
            }

            $existingValue = getenv($key);
            if ($overwrite || $existingValue === false || trim((string) $existingValue) === '') {
                putenv($key . '=' . $value);
                $_ENV[$key] = $value;
                $_SERVER[$key] = $value;
            }
        }
    }
}

if (!function_exists('env_value')) {
    function env_value(string $key, string $default = ''): string
    {
        $value = getenv($key);
        if ($value !== false && trim((string) $value) !== '') {
            return (string) $value;
        }

        if (array_key_exists($key, $_ENV) && trim((string) $_ENV[$key]) !== '') {
            return (string) $_ENV[$key];
        }

        if (array_key_exists($key, $_SERVER) && trim((string) $_SERVER[$key]) !== '') {
            return (string) $_SERVER[$key];
        }

        return $default;
    }
}

load_env_file(null, true);
