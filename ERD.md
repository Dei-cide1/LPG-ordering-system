# Entity Relationship Diagram Reference

This file documents the current entity relationships in [aj_trading.sql](file:///c:/xampp/htdocs/LPG-ordering-system/database/aj_trading.sql) for crow's foot modeling and chapter documentation.

## Core Entities

- `users`
  - All system users.
  - Roles:
    - `customer`
    - `staff`
    - `admin`

- `staff_profiles`
  - Staff-only operational profile.
  - Currently stores rider availability.

- `service_areas`
  - Supported delivery coverage areas.
  - Logical uniqueness is:
    - `barangay_name`
    - `city`

- `settings`
  - System runtime configuration.

- `setting_reward_product`
  - Tiny reference table for FK-sensitive settings (ties settings to a reward product).

- `customer_addresses`
  - Saved customer delivery addresses.
  - `city` is derived through `service_areas`.

- `products`
  - LPG cylinder products and reward products.

- `cart_items`
  - Active customer cart rows before checkout.
  - Unique by:
    - `customer_id`
    - `product_id`
    - `purchase_type`

- `orders`
  - Main checkout transaction record.
  - Includes immutable delivery snapshot fields.
  - `order_number` — public business identifier (format: `ORD-YYYYMMDD-XXXX`).

- `order_items`
  - Line items stored per order.

- `deliveries`
  - Rider assignment and delivery execution records.

- `cancellation_requests`
  - Customer cancellation requests tied to orders.

- `reward_ledger`
  - Reward-product ownership or redemption quantity per user and product.

- `transactions`
  - Payment state per order.
  - Customer ownership is derived through the related order.
  - `transaction_number` — public payment identifier (format: `TXN-YYYYMMDD-XXXX`).

- `inventory_movements`
  - Audit trail for all physical product stock changes.
  - Formally constrained to `products` via `product_id`.
  - Optionally linked to `users` via `created_by` (the actor causing the movement).
  - Uses polymorphic `reference_type` and `reference_id` for link backs to orders, deliveries, or manual adjustments.

- `activity_logs`
  - Audit and operational activity records.
  - Formally constrained to `users` via `user_id`.
  - Uses a weakly typed `reference_type + reference_id` pair intentionally for flexible logging.

- `email_otps`
  - OTP verification records keyed by `email + purpose`.
  - Optionally linked to `users` for ERD connectedness.

- `rate_limits`
  - Middleware request tracking by IP.
  - Optionally linked to `users` for authenticated requests to ensure ERD connectedness.

## Primary Keys

- `users.id`
- `staff_profiles.user_id`
- `service_areas.id`
- `settings.key`
- `setting_reward_product.setting_key`
- `customer_addresses.id`
- `products.id`
- `cart_items.id`
- `orders.id`
- `order_items.id`
- `deliveries.id`
- `cancellation_requests.id`
- `reward_ledger.id`
- `transactions.id`
- `inventory_movements.id`
- `activity_logs.id`
- `email_otps (email, purpose)` composite primary key
- `rate_limits.id`

## Main Relationships

### `users`
- **users** has **staff_profiles**
- **users** has **customer_addresses**
- **users** has **cart_items**
- **users** has **orders**
- **users** has **deliveries**
- **users** has **cancellation_requests**
- **users** has **reward_ledger**
- **users** has **activity_logs**
- **users** has **transactions**
- **users** has **inventory_movements**
- **users** has **email_otps**
- **users** has **rate_limits**

### `staff_profiles`
- **staff_profiles** belongs to **users** (`staff_profiles.user_id` → `users.id`)

### `service_areas`
- **service_areas** has **customer_addresses**

### `customer_addresses`
- **customer_addresses** belongs to **users** (`customer_addresses.customer_id` → `users.id`)
- **customer_addresses** belongs to **service_areas** (`customer_addresses.barangay_id` → `service_areas.id`)
- **customer_addresses** has **orders**

### `settings`
- **settings** has **setting_reward_product**

### `setting_reward_product`
- **setting_reward_product** belongs to **settings** (`setting_reward_product.setting_key` → `settings.key`)
- **setting_reward_product** belongs to **products** (`setting_reward_product.product_id` → `products.id`)

### `products`
- **products** has **cart_items**
- **products** has **order_items**
- **products** has **inventory_movements**
- **products** has **reward_ledger**
- **products** has **setting_reward_product**

### `cart_items`
- **cart_items** belongs to **users** (`cart_items.customer_id` → `users.id`)
- **cart_items** belongs to **products** (`cart_items.product_id` → `products.id`)

### `orders`
- **orders** belongs to **users** (`orders.customer_id` → `users.id` & `orders.returned_by` → `users.id`)
- **orders** belongs to **customer_addresses** (`orders.address_id` → `customer_addresses.id`)
- **orders** has **order_items**
- **orders** has **deliveries**
- **orders** has **cancellation_requests**
- **orders** has **transactions**

### `order_items`
- **order_items** belongs to **orders** (`order_items.order_id` → `orders.id`)
- **order_items** belongs to **products** (`order_items.product_id` → `products.id`)

### `deliveries`
- **deliveries** belongs to **orders** (`deliveries.order_id` → `orders.id`)
- **deliveries** belongs to **users** (`deliveries.staff_id` → `users.id`)

### `cancellation_requests`
- **cancellation_requests** belongs to **orders** (`cancellation_requests.order_id` → `orders.id`)
- **cancellation_requests** belongs to **users** (`cancellation_requests.requested_by` → `users.id`)

### `transactions`
- **transactions** belongs to **orders** (`transactions.order_id` → `orders.id`)
- **transactions** belongs to **users** (`transactions.confirmed_by` → `users.id`)

### `reward_ledger`
- **reward_ledger** belongs to **users** (`reward_ledger.user_id` → `users.id`)
- **reward_ledger** belongs to **products** (`reward_ledger.product_id` → `products.id`)

### `inventory_movements`
- **inventory_movements** belongs to **users** (`inventory_movements.created_by` → `users.id`)
- **inventory_movements** belongs to **products** (`inventory_movements.product_id` → `products.id`)

### `activity_logs`
- **activity_logs** belongs to **users** (`activity_logs.user_id` → `users.id`)

### `email_otps`
- **email_otps** belongs to **users** (`email_otps.user_id` → `users.id`)

### `rate_limits`
- **rate_limits** belongs to **users** (`rate_limits.user_id` → `users.id`)

## Crow's Foot Notation Guide

- `||` = exactly one
- `o|` = zero or one
- `|{` = one or many
- `o{` = zero or many

## Crow's Foot Relationship Lines

- `users ||--o| staff_profiles`
- `users ||--o{ customer_addresses`
- `users ||--o{ cart_items`
- `users ||--o{ orders`
- `users ||--o{ deliveries`
- `users ||--o{ cancellation_requests`
- `users ||--o{ reward_ledger`
- `users ||--o{ activity_logs`
- `users ||--o{ inventory_movements`
- `users ||--o{ transactions`
- `users ||--o{ email_otps`
- `users ||--o{ rate_limits`
- `service_areas ||--o{ customer_addresses`
- `settings ||--o| setting_reward_product`
- `products ||--o{ cart_items`
- `products ||--o{ order_items`
- `products ||--o{ inventory_movements`
- `products ||--o{ reward_ledger`
- `products ||--o| setting_reward_product`
- `customer_addresses ||--o{ orders`
- `orders ||--|{ order_items`
- `orders ||--o| deliveries`
- `orders ||--o| cancellation_requests`
- `orders ||--o| transactions`

## Important Design Notes

### 1. Orders Keep Immutable Delivery Snapshots

`orders` stores:

- `delivery_name`
- `delivery_phone`
- `delivery_address_line`
- `delivery_barangay`
- `delivery_city`

These are copied from the chosen customer address at checkout so historical orders do not change when a customer edits saved addresses later.

### 2. Order Items Keep Checkout Snapshots

`order_items` stores:

- `purchase_type`
- `unit_price`
- `subtotal`

These preserve the exact transaction state used during checkout.

### 3. Availability Is Staff-Specific

`staff_profiles` exists to isolate rider-only attributes from `users`.

Current staff-specific field:

- `availability`

### 4. Service Areas Are Uniquely Identified By Barangay And City

`service_areas` is protected by:

- schema uniqueness on `(barangay_name, city)`
- service-layer duplicate checks before save
- write normalization of location names

This prevents ambiguous coverage rows from entering address or checkout flows.

### 5. Public Business Identifiers

Both `orders` and `transactions` carry auto-generated, human-readable identifiers:

- `orders.order_number` — Format: `ORD-YYYYMMDD-XXXX` (e.g. `ORD-20260516-0007`)
- `transactions.transaction_number` — Format: `TXN-YYYYMMDD-XXXX` (e.g. `TXN-20260516-0004`)

These are generated in the model layer immediately after row insertion. Internal PKs (`id`) remain the system relation key; public identifiers are what users see in the UI.

### 6. Transactions Depend On Orders, Not Customers Directly

`transactions` no longer stores `customer_id`.

Customer ownership is derived through:

- `transactions.order_id -> orders.customer_id`

### 7. OTP Design Is Purpose-Scoped

`email_otps` is keyed by:

- `email`
- `purpose`

This allows:

- one active `REGISTER` OTP per email
- one active `RESET` OTP per email

### 8. Cart Identity Includes Purchase Type

The same product can appear in cart under different purchase intents.

That is why cart-row uniqueness is:

- `customer_id`
- `product_id`
- `purchase_type`

### 9. Academic Relationship Compromises

For ERD connectedness purposes, some tables have optional nullable relationships:
- `activity_logs.user_id` (enforced via FK to `users`)
- `email_otps.user_id` (nullable FK to `users`)
- `rate_limits.user_id` (nullable FK to `users`)
- `setting_reward_product` (bridge reference table formally linking `settings` and `products`)

These prevent the entities from being isolated in the ERD while keeping the runtime logic and architectural flow unblocked (e.g., rate limits and OTPs can still occur for unauthenticated/unregistered users).

### 10. Pricing And Logging Tradeoffs Remain Explicit

Accepted current tradeoffs:

- `products.price_with_return`
- `products.price_without_return`

These remain in place because the current LPG pricing model is stable and a separate pricing table would be a staged migration, not a safe cleanup change.

- `activity_logs.reference_type`
- `activity_logs.reference_id`

These remain intentionally weakly typed because the log table is not the source of transactional truth and a stricter redesign would broaden scope without improving the critical business flows.
