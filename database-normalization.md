# Database Normalization Review

This review reflects the current schema in [aj_trading.sql](C:/xampp/htdocs/LPG-ordering-system/database/aj_trading.sql) after the safe normalization pass.

The database is now mostly aligned with 3NF for master and operational tables, while preserving intentional denormalization for immutable order snapshots and transaction-history fields.

## Strict 3NF Tables

These tables are structurally in strict 3NF for the current scope.

- `users`
  - Stores atomic identity fields:
    - `first_name`
    - `middle_name`
    - `last_name`
  - Authentication and role fields depend only on `id`.

- `staff_profiles`
  - Stores staff-only availability data keyed by `user_id`.
  - Removes a role-specific attribute from the general `users` table.

- `service_areas`
  - Reference table for coverage areas.
  - `(barangay_name, city)` is unique, preventing duplicate ambiguous areas.

- `settings`
  - Key-value configuration table keyed by `key`.

- `products`
  - Product attributes depend on `id`.
  - Current pricing columns remain functionally valid for the implemented domain.

- `customer_addresses`
  - Stores address-specific customer data.
  - `city` has been removed because it is determined through:
    - `customer_addresses.barangay_id -> service_areas.city`

- `cart_items`
  - Cart-row identity is now logically unique by:
    - `(customer_id, product_id, purchase_type)`
  - This allows the same product to exist in cart under different purchase intents without collision.

- `deliveries`
  - Delivery execution fields depend on `id`.

- `cancellation_requests`
  - Cancellation request fields depend on `id`.

- `reward_ledger`
  - Reward ownership/availability rows depend on `id`, with business uniqueness enforced separately.

- `transactions`
  - `customer_id` has been removed because it is fully determined by:
    - `transactions.order_id -> orders.customer_id`
  - Payment state now depends only on the transaction row and its linked order.

- `activity_logs`
  - Log/event records are append-only and structurally acceptable for this scope.
  - `reference_type + reference_id` remains a weakly typed polymorphic logging tradeoff, not a current relational regression.

- `email_otps`
  - Composite key `(email, purpose)` is correct for OTP identity.

## Intentionally Denormalized Tables

These tables intentionally preserve duplicated or derived values because they represent transaction snapshots or workflow history.

### `orders`

Intentional snapshot fields:

- `delivery_name`
- `delivery_phone`
- `delivery_address_line`
- `delivery_barangay`
- `delivery_city`

These preserve the exact delivery details used at checkout even if the customer later edits their saved address.

Intentional workflow/state fields:

- `purchase_type`
- `cylinder_qty`
- `requires_return`
- `returned_qty`
- `return_status`
- `returned_at`
- `returned_by`

These support delivery and return execution history. They are not normalization mistakes.

### `order_items`

Intentional checkout snapshot fields:

- `purchase_type`
- `return_empty`
- `unit_price`
- `subtotal`

These preserve the exact pricing and item intent used at checkout, which must not drift if product data changes later.

## Real Normalization Fixes Applied

The following issues were real 1NF-3NF gaps and were corrected safely.

### 1. Users name atomicity

Fixed:

- `users.name`

Replaced with:

- `users.first_name`
- `users.middle_name`
- `users.last_name`

Compatibility note:
- Services still expose a composed `name` value for existing UI and response compatibility.

### 2. Staff-only availability separation

Fixed:

- `users.availability`

Moved to:

- `staff_profiles(user_id, availability)`

Reason:
- Availability is a staff-only attribute and should not live on every user row.

### 3. Customer address city redundancy

Fixed:

- removed `customer_addresses.city`

Reason:
- `barangay_id` already determines the city through `service_areas`.

### 4. Service area ambiguity

Fixed:

- added `UNIQUE (barangay_name, city)` on `service_areas`
- normalized service-area names before save
- added service-layer duplicate checks before insert/update

Reason:
- Prevents duplicate area definitions that would weaken address integrity.
- Prevents logically duplicate rows caused by inconsistent whitespace or repeated admin input.

### 5. Cart row identity mismatch

Fixed:

- old uniqueness: `UNIQUE(customer_id, product_id)`
- new uniqueness: `UNIQUE(customer_id, product_id, purchase_type)`

Reason:
- The same LPG product can validly appear in cart under different purchase types.

### 6. Transaction redundancy

Fixed:

- removed `transactions.customer_id`

Reason:
- It is fully determined by `order_id`.

## Integrity Notes

The remaining relationally important invariants are now enforced at both schema level and write-path level where needed.

- `service_areas`
  - hard guard:
    - `UNIQUE (barangay_name, city)`
  - write-path guard:
    - duplicate detection before insert/update
    - whitespace normalization before persistence

- `cart_items`
  - hard guard:
    - `UNIQUE (customer_id, product_id, purchase_type)`
  - application alignment:
    - cart and checkout now use `cart_item_id` so item identity cannot silently overwrite a different purchase-type row

## Safe Deferral

### Product pricing normalization

Structurally valid future option:

- replace:
  - `products.price_with_return`
  - `products.price_without_return`
- with:
  - `product_prices(product_id, purchase_type, price)`

Why deferred:
- the current two-column pricing model is stable for the actual LPG domain
- changing it now would create broad migration risk across:
  - product admin
  - cart
  - checkout
  - buy-now
  - order snapshot creation
  - reporting/tests

Conclusion:
- valid as a staged future normalization step
- not safe enough to force in this pass

### Activity log polymorphic references

Current structure:

- `activity_logs.reference_type`
- `activity_logs.reference_id`

Why accepted for now:
- the table is an audit/log surface, not a transactional source of truth
- redesigning it into strict typed foreign keys would require a broader logging model change
- that work would not improve checkout, delivery, stock, auth, or reporting correctness right now

Conclusion:
- accepted tradeoff
- not a current normalization defect that justifies broad redesign in this pass

## Practical Conclusion

The best defensible classification now is:

> The database follows Third Normal Form (3NF) for core entities, identity data, service areas, addresses, cart rows, OTP records, and transactions. Selected transactional tables such as `orders` and `order_items` remain intentionally denormalized to preserve immutable checkout snapshots and operational workflow history.

## Short Defense Statement

You can use this wording directly:

> The schema generally follows Third Normal Form (3NF) for master and operational data. Intentional denormalization is retained only in transactional snapshot tables such as `orders` and `order_items` so that historical delivery details, pricing, and return workflow state remain accurate after checkout.
