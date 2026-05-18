-- Migration: 002_create_rate_limits_table
-- Creates the rate_limits table used by the RateLimiter middleware.
-- The UNIQUE key (key, ip) ensures only one active bucket per action+IP.
-- Run this once against the aj_trading database.

CREATE TABLE IF NOT EXISTS `rate_limits` (
    `id`           BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
    `key`          VARCHAR(128)     NOT NULL COMMENT 'Logical action key, e.g. auth:login',
    `ip`           VARCHAR(45)      NOT NULL COMMENT 'Client IP (IPv4 or IPv6)',
    `hits`         INT UNSIGNED     NOT NULL DEFAULT 1,
    `window_start` DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `created_at`   DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at`   DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_rate_limits_key_ip` (`key`, `ip`),
    INDEX `idx_rate_limits_window` (`key`, `ip`, `window_start`)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci
  COMMENT='Database-backed rate limiter buckets';
