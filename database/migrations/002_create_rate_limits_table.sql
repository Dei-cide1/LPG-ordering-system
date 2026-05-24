CREATE TABLE `rate_limits` (
    `id`           BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
    `key`          VARCHAR(128)     NOT NULL, -- e.g. auth:login
    `ip`           VARCHAR(45)      NOT NULL, -- IPv4 or IPv6
    `hits`         INT UNSIGNED     NOT NULL DEFAULT 1,
    `window_start` DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `created_at`   DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at`   DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_rate_limits_key_ip` (`key`, `ip`),
    INDEX `idx_rate_limits_window` (`key`, `ip`, `window_start`)
);