-- =============================================================================
-- Migration: Reward Distribution Settings
-- Run this in phpMyAdmin against the aj_trading database.
-- Safe to run multiple times (ON DUPLICATE KEY UPDATE = no-op).
-- =============================================================================

-- 1. Allow NULL user_id on activity_logs so system warnings (no human actor)
--    can be recorded without violating the FK constraint.
ALTER TABLE `activity_logs`
    MODIFY COLUMN `user_id` INT NULL,
    DROP FOREIGN KEY IF EXISTS `fk_activity_logs_user_id`;

-- 2. Seed the two new reward distribution settings.
INSERT INTO `settings` (`key`, `value`, updated_at)
VALUES
    ('reward_distribution_mode', 'random', NOW()),
    ('reward_fixed_product_id',  '',       NOW())
ON DUPLICATE KEY UPDATE updated_at = updated_at;
