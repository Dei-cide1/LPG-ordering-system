# Endpoints

This file documents the active HTTP surface used by the frontend.

## Conventions

- Base API path: `/backend/api`
- Auth: bearer token on protected routes
- Response envelope: `status`, `message`, `data`
- Customer, rider/staff, and admin routes are role-protected

## Common Headers

### Public JSON request

```http
Content-Type: application/json
Accept: application/json
```

### Protected JSON request

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

### Protected file upload request

```http
Accept: application/json
Authorization: Bearer <token>
Content-Type: multipart/form-data
```

## Common Response Shape

### Success

```json
{
  "status": "success",
  "message": "Operation completed successfully.",
  "data": {}
}
```

### Error

```json
{
  "status": "error",
  "message": "Validation failed.",
  "data": {}
}
```

## How Responses Are Triggered

- Success is returned when the request passes:
  - route and method match
  - auth and role checks
  - payload validation
  - business-state validation
  - DB read/write execution
- Error is returned when one of those boundaries fails.
- Status-code meaning in practice:
  - `401 Unauthorized`: missing, invalid, expired, or revoked token
  - `403 Forbidden`: authenticated user has the wrong role
  - `404 Not Found`: route or target resource does not exist
  - `405 Method Not Allowed`: wrong HTTP verb for the route
  - `422 Unprocessable Entity`: validation or business-rule rejection
  - `500 Internal Server Error`: unexpected backend/runtime/DB failure

## Public / Shared

### Auth

- `POST /auth/login`
  - Authenticate user and return session/token payload
  - Headers:

```http
Content-Type: application/json
Accept: application/json
```

  - Sample payload:

```json
{
  "email": "customer@example.com",
  "password": "secret123"
}
```

  - Success example:

```json
{
  "status": "success",
  "message": "Login successful.",
  "data": {
    "user": {
      "id": 8,
      "name": "Customer Name",
      "role": "customer"
    },
    "token": "<jwt>"
  }
}
```

  - Success is triggered when:
    - credentials are valid
    - account is allowed to log in

  - Error example:

```json
{
  "status": "error",
  "message": "Invalid email or password.",
  "data": {}
}
```

  - Error is triggered when:
    - email/password is wrong
    - guest-only route is called by an already authenticated user

- `POST /auth/logout`
  - Invalidate current session
  - Headers:

```http
Accept: application/json
Authorization: Bearer <token>
```

  - Success example:

```json
{
  "status": "success",
  "message": "Logged out successfully from all sessions.",
  "data": {}
}
```

  - Success is triggered when:
    - authenticated user explicitly logs out

  - Error is triggered when:
    - token is missing or invalid

## Customer

### Products

- `GET /products`
  - Customer-visible sellable products only
  - Excludes reward items
  - Excludes unavailable and out-of-stock products
  - Headers:

```http
Accept: application/json
Authorization: Bearer <token>
```

  - Success example:

```json
{
  "status": "success",
  "message": "Products retrieved successfully.",
  "data": {
    "products": [
      {
        "id": 1,
        "name": "11kg LPG Cylinder",
        "size": "11kg",
        "price_with_return": 900,
        "price_without_return": 1200,
        "stock_quantity": 12,
        "status": "available"
      }
    ]
  }
}
```

  - Success is triggered when:
    - customer products page loads or refreshes

- `GET /products/{id}`
  - Single customer-visible product
  - Triggered when:
    - customer opens product details / buy-now flow

### Cart

- `GET /cart`
  - Return current cart with sanitized quantities
  - Headers:

```http
Accept: application/json
Authorization: Bearer <token>
```

  - Success example:

```json
{
  "status": "success",
  "message": "Cart retrieved successfully.",
  "data": {
    "items": [
      {
        "product_id": 1,
        "name": "11kg LPG Cylinder",
        "quantity": 2,
        "purchase_type": "EXCHANGE",
        "unit_price": 900,
        "subtotal": 1800
      }
    ],
    "total": 1800
  }
}
```

  - Success is triggered when:
    - customer opens cart
    - customer refreshes cart page
    - frontend reloads cart after add/update/remove

- `POST /cart`
  - Add item to cart
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "product_id": 1,
  "quantity": 2,
  "purchase_type": "EXCHANGE"
}
```

  - Success example:

```json
{
  "status": "success",
  "message": "Item added to cart successfully.",
  "data": {
    "items": [
      {
        "product_id": 1,
        "quantity": 2,
        "purchase_type": "EXCHANGE",
        "unit_price": 900,
        "subtotal": 1800
      }
    ],
    "total": 1800
  }
}
```

  - Success is triggered when:
    - product exists
    - purchase type is valid
    - requested quantity is within current stock

  - Error example:

```json
{
  "status": "error",
  "message": "Requested quantity exceeds current stock.",
  "data": {}
}
```

  - Error is triggered when:
    - quantity is `<= 0`
    - product is unavailable
    - reward item is sent into paid cart
    - requested quantity exceeds current stock

- `PUT /cart`
  - Update item quantity or purchase type
  - Same handler as `PATCH /cart`
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "product_id": 1,
  "quantity": 3,
  "purchase_type": "PURCHASE"
}
```

  - Success example:

```json
{
  "status": "success",
  "message": "Cart item updated successfully.",
  "data": {
    "items": [
      {
        "product_id": 1,
        "quantity": 3,
        "purchase_type": "PURCHASE",
        "unit_price": 1200,
        "subtotal": 3600
      }
    ],
    "total": 3600
  }
}
```

  - Success is triggered when:
    - existing cart item is found
    - updated quantity remains within current stock

  - Error example:

```json
{
  "status": "error",
  "message": "Requested quantity exceeds current stock.",
  "data": {}
}
```

  - Error is triggered when:
    - cart item is not found
    - requested quantity exceeds current stock

- `PATCH /cart`
  - Same update handler as `PUT /cart`

- `DELETE /cart`
  - Remove item by `product_id`
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "product_id": 1
}
```

  - Success example:

```json
{
  "status": "success",
  "message": "Item removed from cart successfully.",
  "data": {
    "removed_product_id": 1
  }
}
```

  - Success is triggered when:
    - matching cart item exists and is removed

  - Error example:

```json
{
  "status": "error",
  "message": "Cart item not found.",
  "data": {}
}
```

  - Error is triggered when:
    - `product_id` is invalid
    - cart item is not found

### Orders

- `GET /orders`
  - List customer orders
  - Triggered when:
    - customer orders page loads, paginates, filters, or polls

- `GET /orders/{id}`
  - Get single customer order
  - Triggered when:
    - customer opens one order details view

- `POST /orders/checkout`
  - Checkout selected cart items
  - Hard stock gate happens here
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "address_id": 4,
  "delivery_date": "2026-04-23",
  "time_slot": "MORNING",
  "selected_product_ids": [1, 2],
  "redeem_rewards": true
}
```

  - Success example:

```json
{
  "status": "success",
  "message": "Order created successfully from cart.",
  "data": {
    "order_id": 41,
    "total_amount": 1800
  }
}
```

  - Success is triggered when:
    - selected paid items are valid
    - address ownership passes
    - schedule passes server validation/normalization
    - stock reservation succeeds inside the transaction

  - Error example:

```json
{
  "status": "error",
  "message": "One or more items are out of stock.",
  "data": {}
}
```

  - Error is triggered when:
    - address, date, slot, or selected items are missing
    - address does not belong to the current customer
    - service area is invalid at checkout time
    - cart selection is empty
    - paid item stock is insufficient
    - reward item stock is insufficient
    - schedule is invalid or in the past

- `POST /orders/buy-now`
  - Create one-item order directly from product flow
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "product_id": 1,
  "quantity": 1,
  "purchase_type": "PURCHASE",
  "address_id": 4,
  "delivery_date": "2026-04-23",
  "time_slot": "AFTERNOON",
  "payment_method": "COD",
  "redeem_rewards": false
}
```

  - Success example:

```json
{
  "status": "success",
  "message": "Order created successfully.",
  "data": {
    "order_id": 42,
    "total_amount": 1200
  }
}
```

  - Success is triggered when:
    - direct single-item checkout passes stock, address, and schedule validation

  - Error example:

```json
{
  "status": "error",
  "message": "Selected delivery schedule is invalid.",
  "data": {}
}
```

  - Error is triggered when:
    - the same stock, address, or schedule validation fails as normal checkout

- `POST /orders/{id}/cancel`
  - Cancel eligible order
  - Success example:

```json
{
  "status": "success",
  "message": "Order cancelled successfully.",
  "data": {
    "order_id": 41,
    "status": "Cancelled"
  }
}
```

  - Success is triggered when:
    - the order belongs to the current customer
    - the order is still in a cancellable state

  - Error is triggered when:
    - the order does not belong to the current customer
    - the order is already assigned, in delivery, failed, delivered, or otherwise not cancellable

- `POST /orders/{id}/reorder`
  - Reorder eligible delivered order
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "delivery_date": "2026-04-24",
  "time_slot": "MORNING",
  "address_id": 4
}
```

  - Success example:

```json
{
  "status": "success",
  "message": "Reorder created successfully.",
  "data": {
    "order_id": 43,
    "total_amount": 1800
  }
}
```

  - Error example:

```json
{
  "status": "error",
  "message": "Reordered items are out of stock.",
  "data": {}
}
```

  - Error is triggered when:
    - original order is not owned by the current customer
    - original order has no reorderable paid items
    - reordered items are now unavailable or out of stock

### Addresses

- `GET /addresses`
  - List customer addresses
  - Triggered when:
    - customer profile or checkout address picker loads

- `POST /addresses`
  - Create address
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "recipient_name": "Juan Dela Cruz",
  "contact_number": "09123456789",
  "house_street": "123 Main St",
  "barangay_id": 12,
  "city": "Mabalacat"
}
```

  - Success example:

```json
{
  "status": "success",
  "message": "Address created successfully.",
  "data": {
    "address_id": 9
  }
}
```

  - Error example:

```json
{
  "status": "error",
  "message": "Please complete all required address fields.",
  "data": {}
}
```

  - Error is triggered when:
    - required address fields are missing
    - barangay or address payload is invalid

- `PUT /addresses/{id}`
  - Update address
  - Sample payload:

```json
{
  "recipient_name": "Juan Dela Cruz",
  "contact_number": "09123456789",
  "house_street": "123 Main St",
  "barangay_id": 12,
  "city": "Mabalacat"
}
```

  - Success is triggered when:
    - address belongs to current customer
    - payload passes validation

  - Error is triggered when:
    - address is not found
    - address belongs to another user

- `DELETE /addresses/{id}`
  - Delete address
  - Success is triggered when:
    - address belongs to current customer and is deleted

  - Error is triggered when:
    - address is not found
    - address belongs to another user

- `PATCH /addresses/{id}/default`
  - Set default address
  - Success is triggered when:
    - target address belongs to current customer

  - Error is triggered when:
    - address is not found
    - address belongs to another user

### Rewards

- `GET /customer/rewards/progress`
  - Reward progress summary
  - Triggered when:
    - rewards page or checkout reward section loads

- `GET /customer/rewards/history`
  - Reward history / ledger view
  - Triggered when:
    - rewards history page loads

- `GET /customer/rewards/catalog`
  - Reward catalog with customer availability
  - Triggered when:
    - rewards catalog page loads

### Customer Settings

- `GET /customer/settings`
  - Public-facing customer settings used by checkout and help UI
  - Triggered when:
    - customer checkout loads
    - shared customer help/contact UI loads

### Profile

- `GET /profile`
  - Get current profile
  - Triggered when:
    - profile page loads

- `PUT /profile`
  - Update profile details
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "name": "Customer Name",
  "email": "customer@example.com",
  "contact_number": "09123456789"
}
```

  - Success is triggered when:
    - authenticated user updates profile with valid payload

  - Error is triggered when:
    - email is invalid
    - email is already used by another account

- `PUT /profile/password`
  - Update password
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "current_password": "old-secret",
  "new_password": "new-secret-123"
}
```

  - Success example:

```json
{
  "status": "success",
  "message": "Password updated successfully.",
  "data": {}
}
```

  - Error example:

```json
{
  "status": "error",
  "message": "Current password is incorrect.",
  "data": {}
}
```

  - Error is triggered when:
    - current password is wrong
    - new password fails validation

## Rider / Staff

### Availability

- `GET /staff/availability`
  - Current rider availability

- `PATCH /staff/availability`
  - Toggle rider availability
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "availability": "Available"
}
```

  - Success example:

```json
{
  "status": "success",
  "message": "Availability updated successfully.",
  "data": {
    "availability": "Available"
  }
}
```

  - Error example:

```json
{
  "status": "error",
  "message": "Invalid availability value.",
  "data": {}
}
```

### Deliveries

- `GET /staff/deliveries`
  - Delivery queue / history
  - Supports status filtering and pagination
  - Triggered when:
    - rider dashboard or deliveries page loads, refreshes, filters, paginates, or polls

- `POST /staff/start`
  - Start assigned delivery
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "order_id": 15
}
```

  - Success example:

```json
{
  "status": "success",
  "message": "Delivery started successfully.",
  "data": {
    "order_id": 15,
    "status": "Out for Delivery"
  }
}
```

  - Error example:

```json
{
  "status": "error",
  "message": "Order is not assigned to the current rider.",
  "data": {}
}
```

  - Error is triggered when:
    - order is not assigned to current rider
    - order is not in `Assigned`

- `POST /staff/complete`
  - Complete delivery
  - For exchange orders, returned quantity is resolved here
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "order_id": 15,
  "returned_qty": 1
}
```

  - Success example:

```json
{
  "status": "success",
  "message": "Delivery completed successfully.",
  "data": {
    "order_id": 15,
    "delivery_status": "Delivered",
    "return_status": "COMPLETE"
  }
}
```

  - Success is triggered when:
    - order belongs to rider
    - order is `Out for Delivery`
    - if exchange, `returned_qty` is valid

  - Error example:

```json
{
  "status": "error",
  "message": "Unable to confirm delivery payment.",
  "data": {}
}
```

  - Error is triggered when:
    - `returned_qty` is missing for exchange order
    - `returned_qty` is negative or above expected return
    - payment confirmation fails
    - delivery state is invalid

- `POST /staff/fail`
  - Mark delivery failed with structured reason
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "order_id": 15,
  "failure_reason": "CUSTOMER_NOT_AVAILABLE",
  "failure_notes": ""
}
```

  - Success example:

```json
{
  "status": "success",
  "message": "Delivery marked as failed.",
  "data": {
    "order_id": 15,
    "status": "Failed",
    "failure_reason": "CUSTOMER_NOT_AVAILABLE"
  }
}
```

  - Error example:

```json
{
  "status": "error",
  "message": "Failure notes are required for OTHER.",
  "data": {}
}
```

  - Error is triggered when:
    - failure reason is invalid
    - `OTHER` is used without `failure_notes`
    - order is not in `Out for Delivery`

## Admin

### Dashboard

- `GET /admin/dashboard`
  - Aggregated snapshot for admin dashboard
  - Triggered when:
    - admin dashboard loads
    - admin dashboard polling refresh runs

### Settings / Backup

- `GET /admin/settings`
  - Full admin settings payload
  - Triggered when:
    - admin settings page loads or refreshes

- `PUT /admin/settings`
  - Update admin-controlled system settings
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "delivery_fee": "50.00",
  "opening_time": "08:00",
  "closing_time": "20:00",
  "contact_email": "support@ajtrading.com",
  "contact_phone": "09123456789",
  "session_timeout_seconds": 86400
}
```

  - Success is triggered when:
    - all required keys are present
    - values pass centralized settings validation

  - Error is triggered when:
    - unknown keys are submitted
    - opening/closing time is invalid
    - session timeout is below minimum
    - contact values are invalid

- `GET /admin/settings/overview`
  - Admin-only counts for settings visibility cards
  - Triggered when:
    - admin settings page loads or refreshes

- `GET /admin/settings/backup?format=sql|json|csv`
  - Admin-only database export download
  - Requires valid admin token and admin role
  - Triggered when:
    - admin chooses a backup format from the settings page modal
  - Notes:
    - `sql` is the restore-grade backup format
    - `json` is a structured snapshot export
    - `csv` is a structured multi-table export, not a single flat CSV dataset for direct spreadsheet import
    - backup export uses a consistent-read transaction and streamed output

### Service Areas

- `GET /admin/service-areas`
  - List configured service coverage
  - Triggered when:
    - admin service-areas page loads or refreshes

- `POST /admin/service-areas`
  - Create service area
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "barangay_name": "San Francisco",
  "city": "Mabalacat",
  "status": "active"
}
```

- `PUT /admin/service-areas/{id}`
  - Update service area
  - Uses the same payload shape as create

- `PATCH /admin/service-areas/{id}`
  - Update service area status only
  - Sample payload:

```json
{
  "status": "inactive"
}
```

### Orders

- `GET /admin/orders`
  - Admin order list
  - Triggered when:
    - admin opens orders page
    - search, filter, page, or per-page changes
    - refresh button or polling runs

- `POST /admin/assign-order`
  - Assign pending order to rider
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "order_id": 15,
  "staff_id": 6
}
```

  - Success example:

```json
{
  "status": "success",
  "message": "Order assigned successfully.",
  "data": {
    "order_id": 15,
    "staff_id": 6,
    "status": "Assigned"
  }
}
```

  - Error example:

```json
{
  "status": "error",
  "message": "Order is not eligible for assignment.",
  "data": {}
}
```

  - Error is triggered when:
    - order id or staff id is invalid
    - order is not in `Pending`
    - rider assignment/service validation fails

### Order History

- `GET /admin/order-history`
  - Server-side paginated order history with search and filters
  - Triggered when:
    - admin opens Order History page
    - search query changes (debounced 400ms)
    - filter modal values change (status, purchase type, date range, time slot)
    - pagination controls are used
    - refresh button is clicked
  - Query parameters:
    - `q` (string, min 2 chars) — search by order_number, id, delivery_name, delivery_phone, customer_id
    - `status` (string) — Pending, Assigned, Out for Delivery, Delivered, Failed, Cancelled
    - `purchase_type` (string) — EXCHANGE, PURCHASE
    - `time_slot` (string) — MORNING, AFTERNOON, EVENING
    - `start_date` (string, YYYY-MM-DD) — filter orders created on or after this date
    - `end_date` (string, YYYY-MM-DD) — filter orders created on or before this date
    - `page` (int, default 1) — current page number
    - `per_page` (int, default 15, max 100) — rows per page
  - Success response shape:

```json
{
  "status": "success",
  "message": "Order history retrieved successfully.",
  "data": {
    "rows": [
      {
        "id": 7,
        "order_number": "ORD-20260516-0007",
        "customer_id": 8,
        "customer_name": "Juan Dela Cruz",
        "customer_email": "juan@example.com",
        "status": "Delivered",
        "total_amount": 550.00,
        "purchase_type": "EXCHANGE",
        "delivery_date": "2026-05-16",
        "time_slot": "MORNING",
        "payment_status": "Paid",
        "transaction_number": "TXN-20260516-0004",
        "created_at": "2026-05-16 08:00:00"
      }
    ],
    "total": 42,
    "page": 1,
    "per_page": 15,
    "total_pages": 3
  }
}
```

### Products

- `GET /admin/products`
  - Full admin product listing
  - Triggered when:
    - admin opens products page, searches, filters, paginates, or refreshes

- `POST /admin/products`
  - Create product
  - Headers:

```http
Accept: application/json
Authorization: Bearer <token>
Content-Type: multipart/form-data
```

  - Sample payload:

```json
{
  "name": "11kg LPG Cylinder",
  "description": "Standard LPG cylinder",
  "size": "11kg",
  "price_with_return": 900,
  "price_without_return": 1200,
  "stock_quantity": 20,
  "image": "https://example.com/lpg.jpg",
  "is_reward": false,
  "status": "available"
}
```

  - Success example:

```json
{
  "status": "success",
  "message": "Product created successfully.",
  "data": {
    "product_id": 12
  }
}
```

  - Error example:

```json
{
  "status": "error",
  "message": "Product price must be a non-negative number.",
  "data": {}
}
```

  - Error is triggered when:
    - required product fields are missing
    - price is negative
    - status is invalid

- `PUT /admin/products/{id}`
  - Full product update
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "name": "11kg LPG Cylinder",
  "description": "Updated description",
  "size": "11kg",
  "price_with_return": 950,
  "price_without_return": 1250,
  "stock_quantity": 18,
  "is_reward": false,
  "status": "available"
}
```

  - Success example:

```json
{
  "status": "success",
  "message": "Product updated successfully.",
  "data": {
    "product_id": 3
  }
}
```

  - Error example:

```json
{
  "status": "error",
  "message": "Product not found.",
  "data": {}
}
```

  - Error is triggered when:
    - product is not found
    - stock is negative
    - status is invalid

- `DELETE /admin/products/{id}`
  - Soft delete / mark unavailable
  - Triggered when:
    - admin removes a product from active selling without hard-deleting it

- `PATCH /admin/products`
  - Product quick actions
  - `action=stock`
  - `action=status`
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample stock payload:

```json
{
  "action": "stock",
  "product_id": 3,
  "stock_quantity": 25
}
```

  - Sample status payload:

```json
{
  "action": "status",
  "product_id": 3,
  "status": "unavailable"
}
```

  - Error example:

```json
{
  "status": "error",
  "message": "Invalid product patch action.",
  "data": {}
}
```

  - Error is triggered when:
    - action is invalid
    - stock is negative
    - status is invalid

- `POST /admin/products/{id}/image`
  - Controlled image upload
  - Triggered when:
    - admin updates product image from product modal/page

### Users / Staff

- `GET /admin/users`
  - Customer accounts / user management
  - Triggered when:
    - admin opens customer management page

- `PATCH /admin/users`
  - User status updates
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "user_id": 8,
  "status": "inactive"
}
```

  - Error example:

```json
{
  "status": "error",
  "message": "Invalid user status.",
  "data": {}
}
```

  - Error is triggered when:
    - user id is invalid
    - status is invalid

- `GET /admin/staff`
  - Rider/staff list
  - Triggered when:
    - admin opens rider/staff management page

- `PATCH /admin/staff`
  - Staff status / availability updates
  - Headers:

```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <token>
```

  - Sample payload:

```json
{
  "staff_id": 6,
  "availability": "Unavailable"
}
```

  - Error example:

```json
{
  "status": "error",
  "message": "Invalid availability value.",
  "data": {}
}
```

  - Error is triggered when:
    - staff id is invalid
    - availability value is invalid

### Deliveries / Operations

- `GET /admin/deliveries`
  - Admin delivery monitoring
  - Triggered when:
    - admin opens delivery operations view

### Logs

- `GET /admin/activity-logs`
  - Paginated logs endpoint
  - Backend-owned filtering and sorting
  - Success example:

```json
{
  "status": "success",
  "message": "Activity logs retrieved successfully.",
  "data": {
    "rows": [
      {
        "id": 101,
        "action": "Assigned order",
        "user_name": "Admin User",
        "created_at": "2026-04-24 10:30:00"
      }
    ],
    "total": 1,
    "page": 1,
    "per_page": 10
  }
}
```

  - Success is triggered when:
    - admin opens logs page
    - search, filter, page, or per-page changes
    - refresh button runs

### Reports

- `GET /admin/reports`
  - Summary report snapshot
  - Triggered when:
    - admin reports page loads summary data

- `GET /admin/reports/orders`
  - Orders report
  - Triggered when:
    - admin opens or filters orders report

- `GET /admin/reports/deliveries`
  - Deliveries report
  - Triggered when:
    - admin opens or filters deliveries report

- `GET /admin/reports/sales`
  - Sales report
  - Triggered when:
    - admin opens or filters sales report

## Operational Invariants

- Stock is soft-filtered in product visibility.
- Cart performs advisory validation only.
- Checkout is the only hard stock gate.
- Delivery does not deduct, restore, or revalidate stock.
- Reward items follow the same checkout stock reservation rules as paid items.
