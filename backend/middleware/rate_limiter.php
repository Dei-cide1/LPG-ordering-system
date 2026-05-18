<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

/**
 * Database-backed rate limiter.
 *
 * Tracks request counts per (key, ip) bucket in the `rate_limits` table.
 * Call enforce_rate_limit() to block exceeding callers with HTTP 429.
 * Call consume_rate_limit() to silently consume one token (no blocking).
 */
class RateLimiter
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    /**
     * Returns the client IP address, respecting common proxy headers.
     */
    public static function clientIp(): string
    {
        $candidates = [
            $_SERVER['HTTP_CF_CONNECTING_IP'] ?? '',   // Cloudflare
            $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '',    // Standard proxy
            $_SERVER['HTTP_X_REAL_IP'] ?? '',          // Nginx proxy
            $_SERVER['REMOTE_ADDR'] ?? '',
        ];

        foreach ($candidates as $candidate) {
            // X-Forwarded-For can be a comma-separated list; take the first
            $ip = trim(explode(',', $candidate)[0]);
            if ($ip !== '' && filter_var($ip, FILTER_VALIDATE_IP) !== false) {
                return $ip;
            }
        }

        return '0.0.0.0';
    }

    /**
     * Increment the hit count and return current count within the window.
     *
     * @param string $key       Logical action key (e.g. "auth:login")
     * @param string $ip        Client IP
     * @param int    $windowSec Window size in seconds
     * @return int Current hit count within the window
     */
    public function hit(string $key, string $ip, int $windowSec): int
    {
        $windowStart = date('Y-m-d H:i:s', time() - $windowSec);

        // Purge stale rows for this key+ip to keep the table lean
        $this->db->prepare(
            'DELETE FROM rate_limits WHERE `key` = :key AND ip = :ip AND window_start < :ws'
        )->execute([':key' => $key, ':ip' => $ip, ':ws' => $windowStart]);

        // Upsert: insert new bucket or increment if already exists within window
        $this->db->prepare(
            'INSERT INTO rate_limits (`key`, ip, hits, window_start)
             VALUES (:key, :ip, 1, NOW())
             ON DUPLICATE KEY UPDATE
                hits = IF(window_start >= :ws2, hits + 1, 1),
                window_start = IF(window_start >= :ws3, window_start, NOW())'
        )->execute([
            ':key' => $key,
            ':ip'  => $ip,
            ':ws2' => $windowStart,
            ':ws3' => $windowStart,
        ]);

        // Read back current count
        $stmt = $this->db->prepare(
            'SELECT hits FROM rate_limits WHERE `key` = :key AND ip = :ip AND window_start >= :ws LIMIT 1'
        );
        $stmt->execute([':key' => $key, ':ip' => $ip, ':ws' => $windowStart]);
        $row = $stmt->fetch();

        return $row ? (int) $row['hits'] : 1;
    }

    /**
     * Read the current hit count without incrementing.
     */
    public function count(string $key, string $ip, int $windowSec): int
    {
        $windowStart = date('Y-m-d H:i:s', time() - $windowSec);
        $stmt = $this->db->prepare(
            'SELECT hits FROM rate_limits WHERE `key` = :key AND ip = :ip AND window_start >= :ws LIMIT 1'
        );
        $stmt->execute([':key' => $key, ':ip' => $ip, ':ws' => $windowStart]);
        $row = $stmt->fetch();
        return $row ? (int) $row['hits'] : 0;
    }
}

/**
 * Enforce rate limiting. Terminates with HTTP 429 if the limit is exceeded.
 *
 * @param string $key        Logical action key (e.g. "auth:login")
 * @param int    $maxHits    Maximum allowed hits within the window
 * @param int    $windowSec  Window size in seconds (default 900 = 15 min)
 */
if (!function_exists('enforce_rate_limit')) {
    function enforce_rate_limit(string $key, int $maxHits, int $windowSec = 900): void
    {
        try {
            $ip      = RateLimiter::clientIp();
            $limiter = new RateLimiter();
            $hits    = $limiter->hit($key, $ip, $windowSec);

            if ($hits > $maxHits) {
                $retryAfter = $windowSec;
                header('Retry-After: ' . $retryAfter);
                error_response(
                    'Too many requests. Please wait ' . ceil($retryAfter / 60) . ' minute(s) and try again.',
                    429
                );
            }
        } catch (Throwable $e) {
            // If rate limiter itself fails (e.g. table missing), log and continue
            // rather than blocking legitimate users — fail open.
            error_log('[RateLimiter] ' . $e->getMessage());
        }
    }
}

/**
 * Global blanket rate limiter for all API requests.
 * More generous than auth-specific limits.
 *
 * Default: 300 requests per 15 minutes per IP.
 */
if (!function_exists('enforce_global_rate_limit')) {
    function enforce_global_rate_limit(int $maxHits = 300, int $windowSec = 900): void
    {
        enforce_rate_limit('global:api', $maxHits, $windowSec);
    }
}
