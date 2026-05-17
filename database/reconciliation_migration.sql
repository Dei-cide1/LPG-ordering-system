-- ============================================================
-- Migration: Missing Empty Cylinder Reconciliation
-- Adds delivery reconciliation columns and transaction
-- additional_charge column. Keeps empty_received for compat.
-- ============================================================

-- Step 1: Add reconciliation columns to deliveries
ALTER TABLE deliveries
  ADD COLUMN expected_empty_qty    INT           NOT NULL DEFAULT 0         AFTER empty_received,
  ADD COLUMN actual_empty_qty      INT           NOT NULL DEFAULT 0         AFTER expected_empty_qty,
  ADD COLUMN missing_empty_qty     INT           NOT NULL DEFAULT 0         AFTER actual_empty_qty,
  ADD COLUMN additional_charge     DECIMAL(10,2) NOT NULL DEFAULT 0.00      AFTER missing_empty_qty,
  ADD COLUMN reconciliation_status ENUM('NONE','RECONCILED') NOT NULL DEFAULT 'NONE'
                                                                            AFTER additional_charge;

-- Step 2: Add additional_charge to transactions
-- amount = original checkout total (immutable)
-- additional_charge = reconciliation penalty (explicit, auditable)
ALTER TABLE transactions
  ADD COLUMN additional_charge DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER amount;
