-- Optional fixtures for a fresh development database. Fixture accounts are inactive.
USE `aj_trading`;
START TRANSACTION;

INSERT INTO `users` (id, first_name, middle_name, last_name, email, password, role, contact_number, reset_required, token_version, status) VALUES
-- Admin
(1, 'System', NULL, 'Admin', 'demo-admin@example.test', '!disabled', 'admin', '09170000001', 0, 0, 'inactive'),
-- Riders (staff)
(2, 'Ramon', 'Santos', 'Dela Cruz', 'demo-rider1@example.test', '!disabled', 'staff', '09171000001', 0, 0, 'inactive'),
(3, 'Eduardo', NULL, 'Villanueva', 'demo-rider2@example.test', '!disabled', 'staff', '09171000002', 0, 0, 'inactive'),
(4, 'Jose', 'Rizal', 'Magtanggol', 'demo-rider3@example.test', '!disabled', 'staff', '09171000003', 0, 0, 'inactive'),
-- Customers
(5, 'Maria', 'Liwanag', 'Santos', 'demo-maria@example.test', '!disabled', 'customer', '09172000001', 0, 0, 'inactive'),
(6, 'Juan', NULL, 'Dela Torre', 'demo-juan@example.test', '!disabled', 'customer', '09172000002', 0, 0, 'inactive'),
(7, 'Luisa', 'Cruz', 'Bautista', 'demo-luisa@example.test', '!disabled', 'customer', '09172000003', 0, 0, 'inactive'),
(8, 'Carlos', NULL, 'Reyes', 'demo-carlos@example.test', '!disabled', 'customer', '09172000004', 0, 0, 'inactive'),
(9, 'Natividad', 'Lim', 'Pascual', 'demo-naty@example.test', '!disabled', 'customer', '09172000005', 0, 0, 'inactive');

INSERT INTO `staff_profiles` (user_id, availability) VALUES
(2, 'Available'),
(3, 'Available'),
(4, 'Unavailable');

INSERT INTO `customer_addresses` (id, customer_id, label, house_street, barangay_id, recipient_name, contact_number, is_default) VALUES
(1, 5, 'Home', 'Blk 3 Lot 12, Rizal Extension', 71, 'Maria Santos', '09172000001', 1),
(2, 5, 'Work', 'Unit 4, Salinap Commercial Center', 73, 'Maria Santos', '09172000001', 0),
(3, 6, 'Home', 'Purok 5, Bolosan Road', 18, 'Juan Dela Torre', '09172000002', 1),
(4, 7, 'Home', 'Lot 9 Palaris Street', 58, 'Luisa Bautista', '09172000003', 1),
(5, 8, 'Home', 'Phase 2 Mamarlao Homes', 48, 'Carlos Reyes', '09172000004', 1),
(6, 9, 'Home', 'Blk 1 Lot 5, Polo Subdivision', 68, 'Natividad Pascual', '09172000005', 1);

INSERT INTO `cart_items` (id, customer_id, product_id, quantity, purchase_type, return_empty) VALUES
(1, 5, 1, 1, 'EXCHANGE', 0),
(2, 7, 2, 1, 'EXCHANGE', 0);

INSERT INTO `orders` (id, order_number, customer_id, address_id, delivery_name, delivery_phone, delivery_address_line, delivery_barangay, delivery_city, status, delivery_date, time_slot, payment_method, total_amount, purchase_type, cylinder_qty) VALUES
(1, 'ORD-20260324-0001', 5, 1, 'Maria Santos', '09172000001', 'Blk 3 Lot 12, Rizal Extension', 'Rizal', 'San Carlos City', 'Delivered', '2026-03-24', 'MORNING', 'Cash on Delivery', 1025.00, 'EXCHANGE', 0),
(2, 'ORD-20260328-0002', 6, 3, 'Juan Dela Torre', '09172000002', 'Purok 5, Bolosan Road', 'Bolosan', 'San Carlos City', 'Out for Delivery', '2026-03-28', 'AFTERNOON', 'Cash on Delivery', 2150.00, 'EXCHANGE', 0),
(3, 'ORD-20260328-0003', 5, 2, 'Maria Santos', '09172000001', 'Unit 4, Salinap Commercial Center', 'Salinap', 'San Carlos City', 'Cancelled', '2026-03-28', 'EVENING', 'Cash on Delivery', 4250.00, 'PURCHASE', 0),
(5, 'ORD-20260326-0005', 5, 1, 'Maria Santos', '09172000001', 'Blk 3 Lot 12, Rizal Extension', 'Rizal', 'San Carlos City', 'Delivered', '2026-03-26', 'AFTERNOON', 'Cash on Delivery', 2050.00, 'EXCHANGE', 0),
(6, 'ORD-20260328-0006', 6, 3, 'Juan Dela Torre', '09172000002', 'Purok 5, Bolosan Road', 'Bolosan', 'San Carlos City', 'Failed', '2026-03-28', 'EVENING', 'Cash on Delivery', 1025.00, 'EXCHANGE', 0);

INSERT INTO `order_items` (id, order_id, product_id, quantity, purchase_type, return_empty, unit_price, subtotal) VALUES
(1, 1, 1, 1, 'EXCHANGE', 0, 1025.00, 1025.00),
(2, 2, 2, 1, 'EXCHANGE', 0, 2150.00, 2150.00),
(3, 3, 1, 1, 'PURCHASE', 0, 4250.00, 4250.00),
(6, 5, 1, 2, 'EXCHANGE', 0, 1025.00, 2050.00),
(7, 6, 1, 1, 'EXCHANGE', 0, 1025.00, 1025.00);

INSERT INTO `deliveries` (id, order_id, staff_id, empty_received, expected_empty_qty, actual_empty_qty, missing_empty_qty, additional_charge, reconciliation_status, assigned_at, started_at, delivered_at, failed_at, failure_reason, failure_notes, notes) VALUES
-- Order 1: 1 EXCHANGE cylinder, full return received — no reconciliation
(1, 1, 2, 1, 1, 1, 0, 0.00, 'NONE',       '2026-03-24 08:00:00', '2026-03-24 08:20:00', '2026-03-24 09:10:00', NULL, NULL, NULL, 'Paid and received expected empty tank.'),
-- Order 2: 1 EXCHANGE cylinder, out for delivery — reconciliation not yet done
(2, 2, 2, 0, 1, 0, 0, 0.00, 'NONE',       '2026-03-28 13:00:00', '2026-03-28 13:20:00', NULL, NULL, NULL, NULL, 'Customer requested contact before arrival.'),
-- Order 5: 2 EXCHANGE cylinders, only 1 returned — missing 1, charge = 4250 - 1025 = 3225
(3, 5, 3, 1, 2, 1, 1, 3225.00, 'RECONCILED', '2026-03-26 14:00:00', '2026-03-26 14:20:00', '2026-03-26 15:20:00', NULL, NULL, NULL, 'Delivered with one missing empty cylinder.'),
-- Order 6: 1 EXCHANGE cylinder, failed — no empties exchanged
(4, 6, 2, 0, 1, 0, 0, 0.00, 'NONE',       '2026-03-28 17:00:00', '2026-03-28 17:20:00', NULL, '2026-03-28 17:45:00', 'NO_EMPTY_TANK_FOR_EXCHANGE', 'Customer could not provide the empty cylinder, so delivery was not completed.', 'Failed exchange delivery attempt.');

INSERT INTO `cancellation_requests` (id, order_id, requested_by, reason, status) VALUES
(1, 3, 5, 'Customer changed schedule due to travel.', 'Pending');

INSERT INTO `transactions` (id, transaction_number, order_id, amount, additional_charge, payment_status, confirmed_by, confirmed_at) VALUES
-- Order 1: full return, no reconciliation charge
(1, 'TXN-20260324-0001', 1, 1025.00,  0.00,    'Paid',   2, '2026-03-24 09:10:00'),
-- Order 2: still out for delivery, no charge yet
(2, 'TXN-20260328-0002', 2, 2150.00, 0.00,    'Unpaid', NULL, NULL),
-- Order 5: 2 cylinders @ 1025 = 2050 base, 1 missing tank penalty = 4250 - 1025 = 3225
(3, 'TXN-20260326-0003', 5, 2050.00, 3225.00, 'Paid',   3, '2026-03-26 15:20:00'),
-- Order 6: failed delivery, no charge
(4, 'TXN-20260328-0004', 6, 1025.00,  0.00,    'Unpaid', NULL, NULL);

INSERT INTO `activity_logs` (id, user_id, action, description, reference_id, reference_type, created_at) VALUES
(1, 1, 'CREATE_PRODUCT', 'Admin created initial LPG products.', 1, 'product', '2026-03-23 08:00:00'),
(2, 5, 'PLACE_ORDER', 'Customer placed order #1.', 1, 'order', '2026-03-24 07:45:00'),
(3, 2, 'MARK_DELIVERED', 'Staff marked order #1 as delivered.', 1, 'delivery', '2026-03-24 09:10:00'),
(4, 5, 'REQUEST_CANCELLATION', 'Customer requested cancellation for order #3.', 3, 'order', '2026-03-28 11:45:00');

COMMIT;
