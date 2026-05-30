DROP DATABASE IF EXISTS `aj_trading`;
CREATE DATABASE `aj_trading` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `aj_trading`;

CREATE TABLE `users` (
    id INT AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(100) NOT NULL,
    middle_name VARCHAR(100) NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('customer', 'staff', 'admin') NOT NULL,
    contact_number VARCHAR(20),
    reset_required BOOLEAN DEFAULT FALSE,
    token_version INT DEFAULT 0,
    status ENUM('active', 'inactive') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE `staff_profiles` (
    user_id INT PRIMARY KEY,
    availability ENUM('Available', 'Unavailable') NOT NULL DEFAULT 'Unavailable',
    CONSTRAINT fk_staff_profiles_user_id FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE `service_areas` (
    id INT AUTO_INCREMENT PRIMARY KEY,
    barangay_name VARCHAR(100) NOT NULL,
    city VARCHAR(100) NOT NULL,
    status ENUM('active', 'inactive') DEFAULT 'active',
    CONSTRAINT uq_service_areas_barangay_city UNIQUE (barangay_name, city)
);

CREATE TABLE `products` (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    size VARCHAR(50),
    price_with_return DECIMAL(10,2) NOT NULL,
    price_without_return DECIMAL(10,2) NOT NULL,
    stock_quantity INT NOT NULL DEFAULT 0,
    empty_stock_quantity INT NOT NULL DEFAULT 0,
    image VARCHAR(255),
    is_reward BOOLEAN NOT NULL DEFAULT FALSE,
    status ENUM('available', 'unavailable') DEFAULT 'available',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE `settings` (
    `key` VARCHAR(100) PRIMARY KEY,
    `value` TEXT NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE `setting_reward_product` (
    setting_key VARCHAR(100) PRIMARY KEY,
    product_id INT NOT NULL,
    CONSTRAINT fk_setting_reward_product_key FOREIGN KEY (setting_key) REFERENCES settings(`key`) ON DELETE CASCADE,
    CONSTRAINT fk_setting_reward_product_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
);

CREATE TABLE `customer_addresses` (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT NOT NULL,
    label VARCHAR(100) NOT NULL,
    house_street TEXT NOT NULL,
    barangay_id INT NOT NULL,
    recipient_name VARCHAR(100) NOT NULL,
    contact_number VARCHAR(20) NULL,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_customer_addresses_customer_id FOREIGN KEY (customer_id) REFERENCES users(id),
    CONSTRAINT fk_customer_addresses_barangay_id FOREIGN KEY (barangay_id) REFERENCES service_areas(id)
);

CREATE TABLE `cart_items` (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    purchase_type ENUM('EXCHANGE','PURCHASE') NOT NULL DEFAULT 'PURCHASE',
    return_empty BOOLEAN DEFAULT FALSE,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_cart_customer_product_purchase UNIQUE (customer_id, product_id, purchase_type),
    CONSTRAINT fk_cart_items_customer_id FOREIGN KEY (customer_id) REFERENCES users(id),
    CONSTRAINT fk_cart_items_product_id FOREIGN KEY (product_id) REFERENCES products(id)
);

CREATE TABLE `orders` (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_number VARCHAR(30) NULL UNIQUE,
    customer_id INT NOT NULL,
    address_id INT NOT NULL,
    delivery_name VARCHAR(100) NOT NULL,
    delivery_phone VARCHAR(20) NULL,
    delivery_address_line TEXT NOT NULL,
    delivery_barangay VARCHAR(100) NOT NULL,
    delivery_city VARCHAR(100) NOT NULL,
    status ENUM('Pending', 'Assigned', 'Out for Delivery', 'Delivered', 'Completed', 'Failed', 'Cancelled') DEFAULT 'Pending',
    delivery_date DATE NOT NULL,
    time_slot ENUM('MORNING', 'AFTERNOON', 'EVENING') NOT NULL,
    payment_method ENUM('Cash on Delivery') NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    purchase_type ENUM('EXCHANGE','PURCHASE') NOT NULL DEFAULT 'PURCHASE',
    cylinder_qty INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_orders_customer_id FOREIGN KEY (customer_id) REFERENCES users(id),
    CONSTRAINT fk_orders_address_id FOREIGN KEY (address_id) REFERENCES customer_addresses(id)
);

CREATE TABLE `order_items` (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    purchase_type ENUM('EXCHANGE','PURCHASE') NOT NULL DEFAULT 'PURCHASE',
    return_empty BOOLEAN DEFAULT FALSE,
    unit_price DECIMAL(10,2) NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    CONSTRAINT fk_order_items_order_id FOREIGN KEY (order_id) REFERENCES orders(id),
    CONSTRAINT fk_order_items_product_id FOREIGN KEY (product_id) REFERENCES products(id)
);

CREATE TABLE `deliveries` (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL UNIQUE,
    staff_id INT NOT NULL,
    empty_received BOOLEAN DEFAULT FALSE,
    expected_empty_qty    INT           NOT NULL DEFAULT 0,
    actual_empty_qty      INT           NOT NULL DEFAULT 0,
    missing_empty_qty     INT           NOT NULL DEFAULT 0,
    additional_charge     DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    reconciliation_status ENUM('NONE','RECONCILED') NOT NULL DEFAULT 'NONE',
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    started_at TIMESTAMP NULL,
    delivered_at TIMESTAMP NULL,
    failed_at TIMESTAMP NULL,
    failure_reason ENUM('CUSTOMER_NOT_AVAILABLE','CUSTOMER_REFUSED','NO_EMPTY_TANK_FOR_EXCHANGE','WRONG_ADDRESS','OTHER') NULL,
    failure_notes TEXT NULL,
    notes TEXT NULL,
    CONSTRAINT fk_deliveries_order_id FOREIGN KEY (order_id) REFERENCES orders(id),
    CONSTRAINT fk_deliveries_staff_id FOREIGN KEY (staff_id) REFERENCES users(id)
);

CREATE TABLE `cancellation_requests` (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL UNIQUE,
    requested_by INT NOT NULL,
    reason TEXT,
    status ENUM('Pending', 'Approved', 'Rejected') DEFAULT 'Pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_cancellation_requests_order_id FOREIGN KEY (order_id) REFERENCES orders(id),
    CONSTRAINT fk_cancellation_requests_requested_by FOREIGN KEY (requested_by) REFERENCES users(id)
);

CREATE TABLE `reward_ledger` (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_reward_ledger_user_product UNIQUE (user_id, product_id),
    CONSTRAINT fk_reward_ledger_user_id FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_reward_ledger_product_id FOREIGN KEY (product_id) REFERENCES products(id)
);

CREATE TABLE `transactions` (
    id INT AUTO_INCREMENT PRIMARY KEY,
    transaction_number VARCHAR(30) NULL UNIQUE,
    order_id INT NOT NULL UNIQUE,
    amount            DECIMAL(10,2) NOT NULL,
    additional_charge DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    payment_status ENUM('Paid', 'Unpaid') DEFAULT 'Unpaid',
    confirmed_by INT NULL,
    confirmed_at TIMESTAMP NULL,
    CONSTRAINT fk_transactions_order_id FOREIGN KEY (order_id) REFERENCES orders(id),
    CONSTRAINT fk_transactions_confirmed_by FOREIGN KEY (confirmed_by) REFERENCES users(id)
);

CREATE TABLE `activity_logs` (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL,
    action VARCHAR(100) NOT NULL,
    description TEXT,
    reference_id INT NULL,
    reference_type VARCHAR(50) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_activity_logs_user_id FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE `email_otps` (
    email VARCHAR(255) NOT NULL,
    user_id INT NULL,
    purpose ENUM('REGISTER', 'RESET') NOT NULL,
    code_hash VARCHAR(255) NOT NULL,
    expires_at DATETIME NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    requested_at DATETIME NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (email, purpose),
    CONSTRAINT fk_email_otps_user FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Tracks every physical inventory state change.
-- movement_type describes direction — quantity is always positive.
-- reference_id/reference_type are polymorphic (order, delivery, admin adjustment, etc.).
CREATE TABLE `inventory_movements` (
    id INT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL,
    movement_type ENUM(
        'SALE_FILLED',
        'RETURN_EMPTY',
        'RESTOCK_REFILL',
        'MANUAL_ADJUSTMENT',
        'DAMAGED',
        'SUPPLIER_PURCHASE'
    ) NOT NULL,
    quantity INT NOT NULL,
    reference_id INT NULL,
    reference_type VARCHAR(50) NULL,
    notes TEXT NULL,
    created_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_inventory_movements_product
        FOREIGN KEY (product_id) REFERENCES products(id),
    CONSTRAINT fk_inventory_movements_user
        FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE `rate_limits` (
    `id`           BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
    `user_id`      INT              NULL,
    `key`          VARCHAR(128)     NOT NULL COMMENT 'Logical action key, e.g. auth:login',
    `ip`           VARCHAR(45)      NOT NULL COMMENT 'Client IP address (IPv4 or IPv6)',
    `hits`         INT UNSIGNED     NOT NULL DEFAULT 1,
    `window_start` DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `created_at`   DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at`   DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_rate_limits_key_ip` (`key`, `ip`),
    INDEX `idx_rate_limits_window` (`key`, `ip`, `window_start`),
    CONSTRAINT fk_rate_limits_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX `idx_users_role_id` ON `users`(role, id);
CREATE INDEX `idx_customer_addresses_customer_default_id` ON `customer_addresses`(customer_id, is_default, id);
CREATE INDEX `idx_products_status_id` ON `products`(status, id);
CREATE INDEX `idx_products_name` ON `products`(name);
CREATE INDEX `idx_orders_customer_id_id` ON `orders`(customer_id, id);
CREATE INDEX `idx_orders_customer_status_id` ON `orders`(customer_id, status, id);
CREATE INDEX `idx_orders_status_id` ON `orders`(status, id);
CREATE INDEX `idx_deliveries_staff_assigned_id` ON `deliveries`(staff_id, assigned_at, id);
CREATE INDEX `idx_activity_logs_user_action_created_id` ON `activity_logs`(user_id, action, created_at, id);
CREATE INDEX `idx_activity_logs_created_id` ON `activity_logs`(created_at, id);
CREATE INDEX `idx_orders_order_number` ON `orders`(order_number);
CREATE INDEX `idx_transactions_transaction_number` ON `transactions`(transaction_number);
CREATE INDEX `idx_inventory_movements_product_created` ON `inventory_movements`(product_id, created_at, id);

-- ---------------------------------------------------------------------------
-- Seed data
-- Password hashes below mirror the current local development database seeds.
-- Replace in production and rotate credentials after first login.
-- ---------------------------------------------------------------------------

INSERT INTO `users` (id, first_name, middle_name, last_name, email, password, role, contact_number, reset_required, token_version, status) VALUES
-- Admin
(1, 'System', NULL, 'Admin', 'admin@gmail.com', '$2y$10$g0tULIsV.CeKIcVB7DrwX.2YNpIpC9URCWnwDB6gWYoCuQg1VYWeS', 'admin', '09170000001', 0, 0, 'active'),
-- Riders (staff)
(2, 'Ramon', 'Santos', 'Dela Cruz', 'rider1@gmail.com', '$2y$10$HusXoAvJ1aZhRkIZDoGhiewKsIGAasEn7LFa9Thvv0ok3loLPjiyK', 'staff', '09171000001', 0, 0, 'active'),
(3, 'Eduardo', NULL, 'Villanueva', 'rider2@gmail.com', '$2y$10$HusXoAvJ1aZhRkIZDoGhiewKsIGAasEn7LFa9Thvv0ok3loLPjiyK', 'staff', '09171000002', 0, 0, 'active'),
(4, 'Jose', 'Rizal', 'Magtanggol', 'rider3@gmail.com', '$2y$10$HusXoAvJ1aZhRkIZDoGhiewKsIGAasEn7LFa9Thvv0ok3loLPjiyK', 'staff', '09171000003', 0, 0, 'active'),
-- Customers
(5, 'Maria', 'Liwanag', 'Santos', 'maria@gmail.com', '$2y$10$HusXoAvJ1aZhRkIZDoGhiewKsIGAasEn7LFa9Thvv0ok3loLPjiyK', 'customer', '09172000001', 0, 0, 'active'),
(6, 'Juan', NULL, 'Dela Torre', 'juan@gmail.com', '$2y$10$HusXoAvJ1aZhRkIZDoGhiewKsIGAasEn7LFa9Thvv0ok3loLPjiyK', 'customer', '09172000002', 0, 0, 'active'),
(7, 'Luisa', 'Cruz', 'Bautista', 'luisa@gmail.com', '$2y$10$HusXoAvJ1aZhRkIZDoGhiewKsIGAasEn7LFa9Thvv0ok3loLPjiyK', 'customer', '09172000003', 0, 0, 'active'),
(8, 'Carlos', NULL, 'Reyes', 'carlos@gmail.com', '$2y$10$HusXoAvJ1aZhRkIZDoGhiewKsIGAasEn7LFa9Thvv0ok3loLPjiyK', 'customer', '09172000004', 0, 0, 'active'),
(9, 'Natividad', 'Lim', 'Pascual', 'naty@gmail.com', '$2y$10$HusXoAvJ1aZhRkIZDoGhiewKsIGAasEn7LFa9Thvv0ok3loLPjiyK', 'customer', '09172000005', 0, 0, 'active');

INSERT INTO `staff_profiles` (user_id, availability) VALUES
(2, 'Available'),
(3, 'Available'),
(4, 'Unavailable');

INSERT INTO `service_areas` (id, barangay_name, city, status) VALUES
(1, 'Abanon', 'San Carlos City', 'active'),
(2, 'Agdao', 'San Carlos City', 'active'),
(3, 'Anando', 'San Carlos City', 'active'),
(4, 'Ano', 'San Carlos City', 'active'),
(5, 'Antipangol', 'San Carlos City', 'active'),
(6, 'Aponit', 'San Carlos City', 'active'),
(7, 'Bacnar', 'San Carlos City', 'active'),
(8, 'Balaya', 'San Carlos City', 'active'),
(9, 'Balayong', 'San Carlos City', 'active'),
(10, 'Baldog', 'San Carlos City', 'active'),
(11, 'Balite Sur', 'San Carlos City', 'active'),
(12, 'Balococ', 'San Carlos City', 'active'),
(13, 'Bani', 'San Carlos City', 'active'),
(14, 'Bega', 'San Carlos City', 'active'),
(15, 'Bocboc', 'San Carlos City', 'active'),
(16, 'Bogaoan', 'San Carlos City', 'active'),
(17, 'Bolingit', 'San Carlos City', 'active'),
(18, 'Bolosan', 'San Carlos City', 'active'),
(19, 'Bonifacio', 'San Carlos City', 'active'),
(20, 'Buenglat', 'San Carlos City', 'active'),
(21, 'Bugallon-Posadas Street', 'San Carlos City', 'active'),
(22, 'Burgos Padlan', 'San Carlos City', 'active'),
(23, 'Cacaritan', 'San Carlos City', 'active'),
(24, 'Caingal', 'San Carlos City', 'active'),
(25, 'Calobaoan', 'San Carlos City', 'active'),
(26, 'Calomboyan', 'San Carlos City', 'active'),
(27, 'Caoayan-Kiling', 'San Carlos City', 'active'),
(28, 'Capataan', 'San Carlos City', 'active'),
(29, 'Cobol', 'San Carlos City', 'active'),
(30, 'Coliling', 'San Carlos City', 'active'),
(31, 'Cruz', 'San Carlos City', 'active'),
(32, 'Doyong', 'San Carlos City', 'active'),
(33, 'Gamata', 'San Carlos City', 'active'),
(34, 'Guelew', 'San Carlos City', 'active'),
(35, 'Ilang', 'San Carlos City', 'active'),
(36, 'Inerangan', 'San Carlos City', 'active'),
(37, 'Isla', 'San Carlos City', 'active'),
(38, 'Libas', 'San Carlos City', 'active'),
(39, 'Lilimasan', 'San Carlos City', 'active'),
(40, 'Longos', 'San Carlos City', 'active'),
(41, 'Lucban', 'San Carlos City', 'active'),
(42, 'M. Soriano', 'San Carlos City', 'active'),
(43, 'Mabalbalino', 'San Carlos City', 'active'),
(44, 'Mabini', 'San Carlos City', 'active'),
(45, 'Magtaking', 'San Carlos City', 'active'),
(46, 'Malacañang', 'San Carlos City', 'active'),
(47, 'Maliwara', 'San Carlos City', 'active'),
(48, 'Mamarlao', 'San Carlos City', 'active'),
(49, 'Manzon', 'San Carlos City', 'active'),
(50, 'Matagdem', 'San Carlos City', 'active'),
(51, 'Mestizo Norte', 'San Carlos City', 'active'),
(52, 'Naguilayan', 'San Carlos City', 'active'),
(53, 'Nilentap', 'San Carlos City', 'active'),
(54, 'Padilla-Gomez', 'San Carlos City', 'active'),
(55, 'Pagal', 'San Carlos City', 'active'),
(56, 'Paitan-Panoypoy', 'San Carlos City', 'active'),
(57, 'Palaming', 'San Carlos City', 'active'),
(58, 'Palaris', 'San Carlos City', 'active'),
(59, 'Palospos', 'San Carlos City', 'active'),
(60, 'Pangalangan', 'San Carlos City', 'active'),
(61, 'Pangoloan', 'San Carlos City', 'active'),
(62, 'Pangpang', 'San Carlos City', 'active'),
(63, 'Parayao', 'San Carlos City', 'active'),
(64, 'Payapa', 'San Carlos City', 'active'),
(65, 'Payar', 'San Carlos City', 'active'),
(66, 'Perez Boulevard', 'San Carlos City', 'active'),
(67, 'PNR Station Site', 'San Carlos City', 'active'),
(68, 'Polo', 'San Carlos City', 'active'),
(69, 'Quezon Boulevard', 'San Carlos City', 'active'),
(70, 'Quintong', 'San Carlos City', 'active'),
(71, 'Rizal', 'San Carlos City', 'active'),
(72, 'Roxas Boulevard', 'San Carlos City', 'active'),
(73, 'Salinap', 'San Carlos City', 'active'),
(74, 'San Juan', 'San Carlos City', 'active'),
(75, 'San Pedro-Taloy', 'San Carlos City', 'active'),
(76, 'Sapinit', 'San Carlos City', 'active'),
(77, 'Supo', 'San Carlos City', 'active'),
(78, 'Talang', 'San Carlos City', 'active'),
(79, 'Tamayo', 'San Carlos City', 'active'),
(80, 'Tandang Sora', 'San Carlos City', 'active'),
(81, 'Tandoc', 'San Carlos City', 'active'),
(82, 'Tarece', 'San Carlos City', 'active'),
(83, 'Tarectec', 'San Carlos City', 'active'),
(84, 'Tayambani', 'San Carlos City', 'active'),
(85, 'Tebag', 'San Carlos City', 'active'),
(86, 'Turac', 'San Carlos City', 'active');

INSERT INTO `settings` (`key`, `value`) VALUES
('delivery_fee', '0.00'),
('opening_time', '08:00'),
('closing_time', '20:00'),
('contact_email', 'Ajtradings101@gmail.com'),
('contact_phone', '09504425891'),
('session_timeout_seconds', '86400'),
('reward_distribution_mode', 'random'),
('reward_fixed_product_id', ''),
('reward_enabled', '1');


INSERT INTO `customer_addresses` (id, customer_id, label, house_street, barangay_id, recipient_name, contact_number, is_default) VALUES
(1, 5, 'Home', 'Blk 3 Lot 12, Rizal Extension', 71, 'Maria Santos', '09172000001', 1),
(2, 5, 'Work', 'Unit 4, Salinap Commercial Center', 73, 'Maria Santos', '09172000001', 0),
(3, 6, 'Home', 'Purok 5, Bolosan Road', 18, 'Juan Dela Torre', '09172000002', 1),
(4, 7, 'Home', 'Lot 9 Palaris Street', 58, 'Luisa Bautista', '09172000003', 1),
(5, 8, 'Home', 'Phase 2 Mamarlao Homes', 48, 'Carlos Reyes', '09172000004', 1),
(6, 9, 'Home', 'Blk 1 Lot 5, Polo Subdivision', 68, 'Natividad Pascual', '09172000005', 1);

INSERT INTO `products` (id, name, description, size, price_with_return, price_without_return, stock_quantity, image, is_reward, status) VALUES
(1, 'MGAS Household', 'Standard household LPG cylinder.', '11kg', 1025.00, 4250.00, 120, 'https://res.cloudinary.com/dchwajzuc/image/upload/v1780111455/lpg-ordering-system/products/product-1-e4387b12c9e9c024.jpg', 0, 'available'),
(2, 'MGAS Commercial', 'Medium commercial LPG cylinder.', '22kg', 2150.00, 7500.00, 75, 'https://res.cloudinary.com/dchwajzuc/image/upload/v1780111433/lpg-ordering-system/products/product-2-12247a51b90aa950.jpg', 0, 'available'),
(3, 'MGAS Industrial', 'Large industrial LPG cylinder.', '50kg', 5250.00, 14000.00, 20, 'https://res.cloudinary.com/dchwajzuc/image/upload/v1780111409/lpg-ordering-system/products/product-3-31ff142677badb0e.jpg', 0, 'available'),
(4, 'MGAS Household', 'Small household LPG cylinder.', '7kg', 700.00, 3250.00, 50, 'https://res.cloudinary.com/dchwajzuc/image/upload/v1780111385/lpg-ordering-system/products/product-4-6f78740aba3569d8.jpg', 0, 'available'),
(5, 'Free Soap', 'Reward item attachable only through checkout opt-in.', '1pc', 0.00, 0.00, 999999, 'https://res.cloudinary.com/dchwajzuc/image/upload/v1780025242/lpg-ordering-system/products/product-9-b20c8353eb45305a.jpg', 1, 'available'),
(6, 'MGAS Portable', 'Small portable LPG cylinder.', '5kg', 550.00, 2750.00, 80, 'https://res.cloudinary.com/dchwajzuc/image/upload/v1780111357/lpg-ordering-system/products/product-6-002f0a900a6359ba.jpg', 0, 'available'),
(7, 'MGAS Portable', 'Extra small portable LPG cylinder.', '2.7kg', 300.00, 1600.00, 100, 'https://res.cloudinary.com/dchwajzuc/image/upload/v1780111331/lpg-ordering-system/products/product-7-a597ee2452ac96c6.jpg', 0, 'available'),
(8, 'MGAS Portable', 'Mini portable LPG cylinder.', '1kg', 150.00, 950.00, 150, 'https://res.cloudinary.com/dchwajzuc/image/upload/v1780111306/lpg-ordering-system/products/product-8-bc14a111596e8585.jpg', 0, 'available');

INSERT INTO `setting_reward_product` (`setting_key`, `product_id`) VALUES
('reward_fixed_product_id', 5);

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

-- Reset AUTO_INCREMENT counters to avoid collisions after explicit id seeding.
ALTER TABLE `users` AUTO_INCREMENT = 10;
ALTER TABLE `service_areas` AUTO_INCREMENT = 87;
ALTER TABLE `customer_addresses` AUTO_INCREMENT = 7;
ALTER TABLE `products` AUTO_INCREMENT = 9;
ALTER TABLE `cart_items` AUTO_INCREMENT = 3;
ALTER TABLE `orders` AUTO_INCREMENT = 7;
ALTER TABLE `order_items` AUTO_INCREMENT = 8;
ALTER TABLE `deliveries` AUTO_INCREMENT = 5;
ALTER TABLE `cancellation_requests` AUTO_INCREMENT = 2;
ALTER TABLE `reward_ledger` AUTO_INCREMENT = 1;
ALTER TABLE `transactions` AUTO_INCREMENT = 5;
ALTER TABLE `activity_logs` AUTO_INCREMENT = 5;
ALTER TABLE `inventory_movements` AUTO_INCREMENT = 1;

-- Rate limiting table
-- Tracks request buckets per (key, ip) for the RateLimiter middleware.
