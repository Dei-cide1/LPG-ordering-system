DROP DATABASE IF EXISTS aj_trading;
CREATE DATABASE aj_trading CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE aj_trading;

CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('customer', 'staff', 'admin') NOT NULL,
    contact_number VARCHAR(20),
    availability ENUM('Available', 'Unavailable') DEFAULT 'Unavailable',
    reset_required BOOLEAN DEFAULT FALSE,
    token_version INT DEFAULT 0,
    status ENUM('active', 'inactive') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE service_areas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    barangay_name VARCHAR(100) NOT NULL,
    city VARCHAR(100) NOT NULL,
    status ENUM('active', 'inactive') DEFAULT 'active'
);

CREATE TABLE customer_addresses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT NOT NULL,
    label VARCHAR(100) NOT NULL,
    house_street TEXT NOT NULL,
    barangay_id INT NOT NULL,
    city VARCHAR(100) NOT NULL,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_customer_addresses_customer_id FOREIGN KEY (customer_id) REFERENCES users(id),
    CONSTRAINT fk_customer_addresses_barangay_id FOREIGN KEY (barangay_id) REFERENCES service_areas(id)
);

CREATE TABLE products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    size VARCHAR(50),
    price_with_return DECIMAL(10,2) NOT NULL,
    price_without_return DECIMAL(10,2) NOT NULL,
    stock_quantity INT NOT NULL DEFAULT 0,
    image VARCHAR(255),
    status ENUM('available', 'unavailable') DEFAULT 'available',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE cart_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    return_empty BOOLEAN DEFAULT FALSE,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_cart_customer_product UNIQUE (customer_id, product_id),
    CONSTRAINT fk_cart_items_customer_id FOREIGN KEY (customer_id) REFERENCES users(id),
    CONSTRAINT fk_cart_items_product_id FOREIGN KEY (product_id) REFERENCES products(id)
);

CREATE TABLE orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT NOT NULL,
    address_id INT NOT NULL,
    status ENUM('Pending', 'Assigned', 'Out for Delivery', 'Delivered', 'Cancelled') DEFAULT 'Pending',
    time_slot ENUM('Morning', 'Afternoon', 'Evening') NOT NULL,
    payment_method ENUM('Cash on Delivery') NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_orders_customer_id FOREIGN KEY (customer_id) REFERENCES users(id),
    CONSTRAINT fk_orders_address_id FOREIGN KEY (address_id) REFERENCES customer_addresses(id)
);

CREATE TABLE order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    return_empty BOOLEAN DEFAULT FALSE,
    unit_price DECIMAL(10,2) NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    CONSTRAINT fk_order_items_order_id FOREIGN KEY (order_id) REFERENCES orders(id),
    CONSTRAINT fk_order_items_product_id FOREIGN KEY (product_id) REFERENCES products(id)
);

CREATE TABLE deliveries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL UNIQUE,
    staff_id INT NOT NULL,
    empty_received BOOLEAN DEFAULT FALSE,
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    started_at TIMESTAMP NULL,
    delivered_at TIMESTAMP NULL,
    notes TEXT NULL,
    CONSTRAINT fk_deliveries_order_id FOREIGN KEY (order_id) REFERENCES orders(id),
    CONSTRAINT fk_deliveries_staff_id FOREIGN KEY (staff_id) REFERENCES users(id)
);

CREATE TABLE cancellation_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL UNIQUE,
    requested_by INT NOT NULL,
    reason TEXT,
    status ENUM('Pending', 'Approved', 'Rejected') DEFAULT 'Pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_cancellation_requests_order_id FOREIGN KEY (order_id) REFERENCES orders(id),
    CONSTRAINT fk_cancellation_requests_requested_by FOREIGN KEY (requested_by) REFERENCES users(id)
);

CREATE TABLE rewards (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT NOT NULL,
    order_id INT NOT NULL,
    trigger_order INT NOT NULL,
    reward_order INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_rewards_customer_id FOREIGN KEY (customer_id) REFERENCES users(id),
    CONSTRAINT fk_rewards_order_id FOREIGN KEY (order_id) REFERENCES orders(id)
);

CREATE TABLE empty_tanks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL UNIQUE,
    quantity INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_empty_tanks_product_id FOREIGN KEY (product_id) REFERENCES products(id)
);

CREATE TABLE transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL UNIQUE,
    customer_id INT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    payment_status ENUM('Paid', 'Unpaid') DEFAULT 'Unpaid',
    confirmed_by INT NULL,
    confirmed_at TIMESTAMP NULL,
    CONSTRAINT fk_transactions_order_id FOREIGN KEY (order_id) REFERENCES orders(id),
    CONSTRAINT fk_transactions_customer_id FOREIGN KEY (customer_id) REFERENCES users(id),
    CONSTRAINT fk_transactions_confirmed_by FOREIGN KEY (confirmed_by) REFERENCES users(id)
);

CREATE TABLE activity_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    action VARCHAR(100) NOT NULL,
    description TEXT,
    reference_id INT NULL,
    reference_type VARCHAR(50) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_activity_logs_user_id FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE password_resets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    status ENUM('Pending', 'Approved', 'Rejected') DEFAULT 'Pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_password_resets_user_id FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX idx_users_role_id ON users(role, id);
CREATE INDEX idx_customer_addresses_customer_default_id ON customer_addresses(customer_id, is_default, id);
CREATE INDEX idx_products_status_id ON products(status, id);
CREATE INDEX idx_products_name ON products(name);
CREATE INDEX idx_orders_customer_id_id ON orders(customer_id, id);
CREATE INDEX idx_orders_customer_status_id ON orders(customer_id, status, id);
CREATE INDEX idx_orders_status_id ON orders(status, id);
CREATE INDEX idx_deliveries_staff_assigned_id ON deliveries(staff_id, assigned_at, id);
CREATE INDEX idx_activity_logs_user_action_created_id ON activity_logs(user_id, action, created_at, id);
CREATE INDEX idx_activity_logs_created_id ON activity_logs(created_at, id);

-- ---------------------------------------------------------------------------
-- Seed data
-- Password hashes below are placeholders generated with bcrypt-style format.
-- Replace in production and rotate credentials after first login.
-- ---------------------------------------------------------------------------

INSERT INTO users (id, name, email, password, role, contact_number, availability, reset_required, token_version, status) VALUES
(1, 'System Admin', 'admin@ajtrading.local', '$2y$10$Sxv8nWlM4L8H0H6CwAqvFe6SM6V0wG5W8YgA3wzN2y0mR7Qd4F0Ea', 'admin', '09170000001', 'Unavailable', 0, 0, 'active'),
(2, 'Marco Dela Cruz', 'staff1@ajtrading.local', '$2y$10$9S2lK0y2v2uW2mC8jYfZt.fOVowx6n8IYIhB5f9wXn0Kp8Q2JvWQe', 'staff', '09170000002', 'Available', 0, 0, 'active'),
(3, 'Ramon Santos', 'staff2@ajtrading.local', '$2y$10$9S2lK0y2v2uW2mC8jYfZt.fOVowx6n8IYIhB5f9wXn0Kp8Q2JvWQe', 'staff', '09170000003', 'Unavailable', 0, 0, 'active'),
(4, 'Ana Reyes', 'ana@ajtrading.local', '$2y$10$VgZzQ5pWmXoUjM3xGkRk8u0k2W2kq4H4cI2X2gP8lM4jN1tP0xw7W', 'customer', '09170000004', 'Unavailable', 0, 0, 'active'),
(5, 'Leo Garcia', 'leo@ajtrading.local', '$2y$10$VgZzQ5pWmXoUjM3xGkRk8u0k2W2kq4H4cI2X2gP8lM4jN1tP0xw7W', 'customer', '09170000005', 'Unavailable', 0, 0, 'active'),
(6, 'Mia Lopez', 'mia@ajtrading.local', '$2y$10$VgZzQ5pWmXoUjM3xGkRk8u0k2W2kq4H4cI2X2gP8lM4jN1tP0xw7W', 'customer', '09170000006', 'Unavailable', 1, 0, 'active');

INSERT INTO service_areas (id, barangay_name, city, status) VALUES
(1, 'Poblacion', 'Mabalacat City', 'active'),
(2, 'Dau', 'Mabalacat City', 'active'),
(3, 'Dolores', 'Mabalacat City', 'active'),
(4, 'Balibago', 'Angeles City', 'inactive');

INSERT INTO customer_addresses (id, customer_id, label, house_street, barangay_id, city, is_default) VALUES
(1, 4, 'Home', 'Blk 3 Lot 12, Sto Nino St.', 1, 'Mabalacat City', 1),
(2, 4, 'Sari-Sari Store', 'McArthur Highway Corner Rizal', 2, 'Mabalacat City', 0),
(3, 5, 'Home', 'Purok 5, Orchid Lane', 3, 'Mabalacat City', 1),
(4, 6, 'Apartment', 'Unit 4B, Luna Residences', 2, 'Mabalacat City', 1);

INSERT INTO products (id, name, description, size, price_with_return, price_without_return, stock_quantity, image, status) VALUES
(1, 'LPG Tank Refill', 'Standard household LPG refill.', '11kg', 920.00, 2850.00, 120, 'assets/images/lpg-11kg.png', 'available'),
(2, 'LPG Tank Refill', 'Medium commercial LPG refill.', '22kg', 1850.00, 5200.00, 75, 'assets/images/lpg-22kg.png', 'available'),
(3, 'LPG Tank Refill', 'Large commercial LPG refill.', '50kg', 4100.00, 9800.00, 20, 'assets/images/lpg-50kg.png', 'available'),
(4, 'Regulator + Hose Set', 'Safety regulator with hose bundle.', 'Accessory', 650.00, 650.00, 35, 'assets/images/regulator-hose.png', 'available');

INSERT INTO cart_items (id, customer_id, product_id, quantity, return_empty) VALUES
(1, 4, 1, 1, 1),
(2, 4, 4, 1, 0),
(3, 6, 2, 1, 1);

INSERT INTO orders (id, customer_id, address_id, status, time_slot, payment_method, total_amount) VALUES
(1, 4, 1, 'Delivered', 'Morning', 'Cash on Delivery', 920.00),
(2, 5, 3, 'Out for Delivery', 'Afternoon', 'Cash on Delivery', 1850.00),
(3, 4, 2, 'Cancelled', 'Evening', 'Cash on Delivery', 1570.00),
(4, 6, 4, 'Pending', 'Morning', 'Cash on Delivery', 1850.00),
(5, 4, 1, 'Delivered', 'Afternoon', 'Cash on Delivery', 920.00);

INSERT INTO order_items (id, order_id, product_id, quantity, return_empty, unit_price, subtotal) VALUES
(1, 1, 1, 1, 1, 920.00, 920.00),
(2, 2, 2, 1, 1, 1850.00, 1850.00),
(3, 3, 1, 1, 1, 920.00, 920.00),
(4, 3, 4, 1, 0, 650.00, 650.00),
(5, 4, 2, 1, 1, 1850.00, 1850.00),
(6, 5, 1, 1, 1, 920.00, 920.00);

INSERT INTO deliveries (id, order_id, staff_id, empty_received, assigned_at, started_at, delivered_at, notes) VALUES
(1, 1, 2, 1, '2026-03-24 08:00:00', '2026-03-24 08:20:00', '2026-03-24 09:10:00', 'Paid and received empty tank.'),
(2, 2, 2, 0, '2026-03-28 13:00:00', '2026-03-28 13:20:00', NULL, 'Customer requested contact before arrival.'),
(3, 5, 3, 1, '2026-03-26 14:00:00', '2026-03-26 14:20:00', '2026-03-26 15:20:00', 'Delivered successfully.');

INSERT INTO cancellation_requests (id, order_id, requested_by, reason, status) VALUES
(1, 3, 4, 'Customer changed schedule due to travel.', 'Pending');


INSERT INTO empty_tanks (id, product_id, quantity) VALUES
(1, 1, 0),
(2, 2, 0),
(3, 3, 0),
(4, 4, 0);

INSERT INTO transactions (id, order_id, customer_id, amount, payment_status, confirmed_by, confirmed_at) VALUES
(1, 1, 4, 920.00, 'Paid', 2, '2026-03-24 09:10:00'),
(2, 2, 5, 1850.00, 'Unpaid', NULL, NULL),
(3, 5, 4, 920.00, 'Paid', 3, '2026-03-26 15:20:00');

INSERT INTO activity_logs (id, user_id, action, description, reference_id, reference_type, created_at) VALUES
(1, 1, 'CREATE_PRODUCT', 'Admin created initial LPG products.', 1, 'product', '2026-03-23 08:00:00'),
(2, 4, 'PLACE_ORDER', 'Customer placed order #1.', 1, 'order', '2026-03-24 07:45:00'),
(3, 2, 'MARK_DELIVERED', 'Staff marked order #1 as delivered.', 1, 'delivery', '2026-03-24 09:10:00'),
(4, 4, 'REQUEST_CANCELLATION', 'Customer requested cancellation for order #3.', 3, 'order', '2026-03-28 11:45:00');

INSERT INTO password_resets (id, user_id, status, created_at) VALUES
(1, 6, 'Pending', '2026-03-28 10:00:00'),
(2, 5, 'Approved', '2026-03-27 15:00:00');

-- Reset AUTO_INCREMENT counters to avoid collisions after explicit id seeding.
ALTER TABLE users AUTO_INCREMENT = 7;
ALTER TABLE service_areas AUTO_INCREMENT = 5;
ALTER TABLE customer_addresses AUTO_INCREMENT = 5;
ALTER TABLE products AUTO_INCREMENT = 5;
ALTER TABLE cart_items AUTO_INCREMENT = 4;
ALTER TABLE orders AUTO_INCREMENT = 6;
ALTER TABLE order_items AUTO_INCREMENT = 7;
ALTER TABLE deliveries AUTO_INCREMENT = 4;
ALTER TABLE cancellation_requests AUTO_INCREMENT = 2;
ALTER TABLE rewards AUTO_INCREMENT = 1;
ALTER TABLE empty_tanks AUTO_INCREMENT = 5;
ALTER TABLE transactions AUTO_INCREMENT = 4;
ALTER TABLE activity_logs AUTO_INCREMENT = 5;
ALTER TABLE password_resets AUTO_INCREMENT = 3;



