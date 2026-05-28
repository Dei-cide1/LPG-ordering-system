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
- `activity_logs.id`
- `email_otps (email, purpose)` composite primary key
- `rate_limits.id`

## Main Relationships

### User Relationships

- `users.id -> staff_profiles.user_id`
  - Only staff users should have a staff profile.
  - Cardinality: `users (1) -> staff_profiles (0..1)`

- `users.id -> customer_addresses.customer_id`
  - One customer can have many saved addresses.
  - Cardinality: `users (1) -> customer_addresses (0..N)`

- `users.id -> cart_items.customer_id`
  - One customer can have many cart rows.
  - Cardinality: `users (1) -> cart_items (0..N)`

- `users.id -> orders.customer_id`
  - One customer can place many orders.
  - Cardinality: `users (1) -> orders (0..N)`

- `users.id -> deliveries.staff_id`
  - One rider can handle many deliveries.
  - Cardinality: `users (1) -> deliveries (0..N)`

- `users.id -> cancellation_requests.requested_by`
  - One user can create many cancellation requests.
  - Cardinality: `users (1) -> cancellation_requests (0..N)`

- `users.id -> reward_ledger.user_id`
  - One user can have many reward ledger rows.
  - Cardinality: `users (1) -> reward_ledger (0..N)`

- `users.id -> activity_logs.user_id`
  - One user can create many log rows (now enforced by DB).
  - Cardinality: `users (1) -> activity_logs (0..N)`

- `users.id -> orders.returned_by`
  - One staff user can confirm many return evaluations.
  - Cardinality: `users (1) -> orders (0..N)`

- `users.id -> transactions.confirmed_by`
  - One staff/admin user can confirm many payment rows.
  - Cardinality: `users (1) -> transactions (0..N)`

- `users.id -> email_otps.user_id`
  - One user can optionally be tied to many OTPs.
  - Cardinality: `users (1) -> email_otps (0..N)`

- `users.id -> rate_limits.user_id`
  - One user can optionally be tied to many rate limits.
  - Cardinality: `users (1) -> rate_limits (0..N)`

### Service Area Relationships

- `service_areas.id -> customer_addresses.barangay_id`
  - One service area can be referenced by many customer addresses.
  - Cardinality: `service_areas (1) -> customer_addresses (0..N)`

### Product Relationships

- `settings.key -> setting_reward_product.setting_key`
  - The generic settings table is bridged to the specific product configuration.
  - Cardinality: `settings (1) -> setting_reward_product (0..1)`

- `products.id -> cart_items.product_id`
  - One product can appear in many cart rows.
  - Cardinality: `products (1) -> cart_items (0..N)`

- `products.id -> order_items.product_id`
  - One product can appear in many order items.
  - Cardinality: `products (1) -> order_items (0..N)`

- `products.id -> reward_ledger.product_id`
  - One product can appear in many reward ledger rows.
  - Cardinality: `products (1) -> reward_ledger (0..N)`

- `products.id -> setting_reward_product.product_id`
  - A reward product can be set as the fixed system reward.
  - Cardinality: `products (1) -> setting_reward_product (0..1)`

### Order Relationships

- `customer_addresses.id -> orders.address_id`
  - One saved address can be the source of many orders.
  - Orders also keep delivery snapshot fields separately.
  - Cardinality: `customer_addresses (1) -> orders (0..N)`

- `orders.id -> order_items.order_id`
  - One order has one or many order items.
  - Cardinality: `orders (1) -> order_items (1..N)`

- `orders.id -> deliveries.order_id`
  - One order has zero or one delivery record.
  - Enforced by `UNIQUE(deliveries.order_id)`.
  - Cardinality: `orders (1) -> deliveries (0..1)`

- `orders.id -> cancellation_requests.order_id`
  - One order has zero or one cancellation request.
  - Enforced by `UNIQUE(cancellation_requests.order_id)`.
  - Cardinality: `orders (1) -> cancellation_requests (0..1)`

- `orders.id -> transactions.order_id`
  - One order has zero or one transaction row.
  - Enforced by `UNIQUE(transactions.order_id)`.
  - Cardinality: `orders (1) -> transactions (0..1)`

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
- `users ||--o{ transactions`
- `users ||--o{ email_otps`
- `users ||--o{ rate_limits`
- `service_areas ||--o{ customer_addresses`
- `settings ||--o| setting_reward_product`
- `products ||--o{ cart_items`
- `products ||--o{ order_items`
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
