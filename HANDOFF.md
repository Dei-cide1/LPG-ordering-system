# AJ Trading Backend - Handoff Context (Completed Work Only)

## Current Scope
- Backend-first implementation for AJ Trading LPG ordering/delivery system.
- Localhost-compatible PHP + MySQL architecture.

## Architecture Rules Applied
- Request flow is enforced as:
  - `request -> middleware -> service -> model -> response`
- API layer does not execute raw SQL.
- Business rules are implemented in services.
- Models are query/data-access focused.
- Order lifecycle is service-owned and constrained.
- Route aliases must not introduce duplicate state meanings.
- API response standard is unified:
  - `status`
  - `message`
  - `data`

## Backend Foundation Completed

### Config
- `backend/config/database.php`
- `backend/config/env.php`
- `.env` loading and fallback support are active.

### Helpers
- `backend/helpers/constants.php`
- `backend/helpers/response.php`
- `backend/helpers/utils.php`

### Middleware
- `backend/middleware/auth_jwt.php`
- `backend/middleware/role_check.php`
- `backend/middleware/validation.php`

## Models Completed
- `backend/models/User.php`
- `backend/models/Product.php`
- `backend/models/Order.php`
- `backend/models/OrderItem.php`
- `backend/models/CartItem.php`
- `backend/models/Delivery.php`
- `backend/models/Address.php`
- `backend/models/Transaction.php`
- `backend/models/ServiceArea.php`
- `backend/models/Reward.php`
- `backend/models/ActivityLog.php`
- `backend/models/PasswordReset.php`
- `backend/models/SystemInfo.php`

## Services Completed
- `backend/services/AuthService.php`
- `backend/services/TokenService.php`
- `backend/services/ProductService.php`
- `backend/services/OrderService.php`
- `backend/services/DeliveryService.php`
- `backend/services/CartService.php`
- `backend/services/AddressService.php`
- `backend/services/RewardService.php`
- `backend/services/TransactionService.php`
- `backend/services/LogService.php`
- `backend/services/SystemInfoService.php`

## API Endpoints Completed

### System
- `GET /api/`

### Auth
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `POST /api/auth/forgot_password`
- `POST /api/auth/reset_password`

### Canonical Customer Resource Endpoints
- `GET /api/products`
- `GET /api/products/{id}`
- `GET /api/cart`
- `POST /api/cart`
- `PUT /api/cart`
- `PATCH /api/cart`
- `DELETE /api/cart`
- `GET /api/orders`
- `GET /api/orders/{id}`
- `POST /api/orders/buy-now`
- `POST /api/orders/checkout`

### Legacy Customer Endpoints Still Present
- `GET /api/customer/products`
- `GET /api/customer/cart`
- `POST /api/customer/cart`
- `PATCH /api/customer/cart`
- `DELETE /api/customer/cart`
- `GET /api/customer/orders`
- `GET /api/customer/orders/{id}`
- `POST /api/customer/orders` is now blocked for order creation
- `GET /api/customer/addresses`
- `POST /api/customer/addresses`
- `PUT /api/customer/addresses`
- `PATCH /api/customer/addresses`
- `DELETE /api/customer/addresses`
- `GET /api/customer/rewards`
- `GET /api/customer/rewards/history`
- `GET /api/customer/rewards/progress`

### Staff
- `GET /api/staff/deliveries`
- `POST /api/staff/start`
- `POST /api/staff/complete`
- `GET /api/staff/availability`
- `PATCH /api/staff/availability`

### Admin
- `GET /api/admin/orders`
- `POST /api/admin/assign-order`
- `GET /api/admin/deliveries`
- `GET /api/admin/products`
- `POST /api/admin/products`
- `PATCH /api/admin/products`
- `GET /api/admin/users`
- `PATCH /api/admin/users`
- `GET /api/admin/staff`
- `PATCH /api/admin/staff`
- `GET /api/admin/empty-tanks`
- `GET /api/admin/reports`

## Authentication and Session Behavior Completed
- JWT generation/verification implemented.
- Token payload includes:
  - `sub`
  - `role`
  - `token_version`
  - standard timing claims
- Bearer-token middleware enforcement is active.
- `token_version` invalidation is integrated (logout/password reset flow).
- `reset_required` is enforced in login validation.

## Order/Delivery Engine Behavior Completed
- Canonical order creation is restricted to:
  - `POST /api/orders/buy-now`
  - `POST /api/orders/checkout`
- Order creation includes:
  - customer/address validation
  - service-area validation
  - order total computation
  - order creation and order-items insertion
  - cart-clear on cart checkout flow only
- Order state machine is enforced in service layer:
  - `Pending -> Assigned`
  - `Assigned -> Out for Delivery`
  - `Assigned -> Cancelled`
  - `Out for Delivery -> Delivered`
- Forbidden transitions are rejected:
  - `Pending -> Out for Delivery`
  - `Pending -> Delivered`
  - `Delivered -> *`
  - generic route-driven status updates
- Stock handling integrated:
  - stock reduction occurs on `Out for Delivery` transition
- Delivery rules integrated:
  - assignment checks
  - queue enforcement
  - single active `Out for Delivery` per staff
  - empty tank return tracking on completion
- Staff flow is intentionally:
  - assign -> start -> complete
- `Assigned` means the order already belongs to the selected staff.
- No separate `accept` lifecycle step exists.

## Transaction (COD) Behavior Completed
- COD transaction record creation is integrated with order creation.
- Transaction status update support:
  - paid
  - unpaid
- Payment confirmation on delivery is integrated:
  - `confirmed_by`
  - `confirmed_at`

## Logging Behavior Completed
- Service-level logging support is implemented.
- Order status changes are logged.
- Password reset actions are logged.
- Admin action logging function exists in log service.

## Reward Behavior (Current Implemented State)
- Reward system is implemented as automatic eligibility check in service layer:
  - logic checks delivered-order count and applies modulo rule on completed orders
  - reward progress and history endpoints are exposed for customers
- `OrderService` currently contains `addFreeSoap(...)` integration in order flow:
  - free-soap product auto-resolution/creation
  - zero-value order item insertion when reward condition is met.

## Runtime Context
- Environment file present: `backend/.env`
- API has been used locally under localhost URL patterns.

## API Testing Header and Payload

### Common Headers
- `Content-Type: application/json`
- `Authorization: Bearer <JWT_TOKEN>` (required for protected endpoints)

### Payload Templates

#### Auth Login
`POST /api/auth/login`
```json
{
  "email": "user@email.com",
  "password": "Password123!"
}
```

#### Auth Register
`POST /api/auth/register`
```json
{
  "name": "Juan Dela Cruz",
  "email": "juan@email.com",
  "password": "Password123!",
  "role": "customer",
  "contact_number": "09171234567"
}
```

#### Customer Create Order
`POST /api/orders/checkout`
```json
{
  "address_id": 1,
  "time_slot": "Morning"
}
```

#### Customer Buy Now Order
`POST /api/orders/buy-now`
```json
{
  "product_id": 2,
  "quantity": 1,
  "return_empty": true,
  "address_id": 3,
  "payment_method": "COD",
  "time_slot": "Morning"
}
```

#### Staff Start Delivery
`POST /api/staff/start`
```json
{
  "order_id": 2
}
```

#### Staff Complete Delivery
`POST /api/staff/complete`
```json
{
  "order_id": 2,
  "empty_received": true
}
```

#### Staff Toggle Availability
`PATCH /api/staff/availability`
```json
{
  "availability": "Available"
}
```

#### Admin Assign Order to Staff
`POST /api/admin/assign-order`
```json
{
  "order_id": 2,
  "staff_id": 3,
  "notes": "Priority delivery"
}
```

#### Admin Create Product
`POST /api/admin/products`
```json
{
  "name": "LPG Tank Refill",
  "description": "Standard refill",
  "size": "11kg",
  "price_with_return": 920,
  "price_without_return": 2850,
  "stock_quantity": 100,
  "status": "available"
}
```

## Complete Endpoint Header and Payload Templates

Base URL: `http://localhost/LPG-ordering-system/backend/api`

### System
- `GET /`
  - Headers:
    - `Content-Type: application/json`
  - Payload: none

### Auth
- `POST /auth/login`
  - Headers:
    - `Content-Type: application/json`
  - Payload:
```json
{
  "email": "user@email.com",
  "password": "Password123!"
}
```

- `POST /auth/register`
  - Headers:
    - `Content-Type: application/json`
  - Payload:
```json
{
  "name": "Juan Dela Cruz",
  "email": "juan@email.com",
  "password": "Password123!",
  "role": "customer",
  "contact_number": "09171234567"
}
```

- `POST /auth/forgot_password`
  - Headers:
    - `Content-Type: application/json`
  - Payload:
```json
{
  "email": "juan@email.com"
}
```

- `POST /auth/reset_password`
  - Headers:
    - `Content-Type: application/json`
  - Payload:
```json
{
  "reset_request_id": 1,
  "new_password": "NewPassword123!"
}
```

- `POST /auth/logout`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

- `GET /auth/me`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

### Canonical Customer Resources (all require customer token)
- `GET /products`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

- `GET /products/{id}`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

- `GET /cart`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

- `POST /cart`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "product_id": 1,
  "quantity": 1,
  "return_empty": true
}
```

- `PUT /cart`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "product_id": 1,
  "quantity": 2,
  "return_empty": false
}
```

- `DELETE /cart`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "product_id": 1
}
```

- `GET /orders`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

- `GET /orders/{id}`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

- `POST /orders/checkout`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "address_id": 1,
  "time_slot": "Morning"
}
```

- `POST /orders/buy-now`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "product_id": 2,
  "quantity": 1,
  "return_empty": true,
  "address_id": 3,
  "payment_method": "COD",
  "time_slot": "Morning"
}
```

- `GET /customer/rewards/history`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

- `GET /customer/rewards/progress`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

### Staff (all require staff token)
- `GET /staff/deliveries`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

- `POST /staff/start`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "order_id": 2
}
```

- `POST /staff/complete`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "order_id": 2,
  "empty_received": true
}
```

### Admin (all require admin token)
- `POST /admin/assign-order`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "order_id": 2,
  "staff_id": 3,
  "notes": "Priority delivery"
}
```
  - Payload:
```json
{
  "product_id": 1
}
```

- `GET /customer/orders`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

- `POST /customer/orders`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "address_id": 1,
  "time_slot": "Morning"
}
```

- `GET /customer/addresses`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

- `POST /customer/addresses`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "label": "Home",
  "house_street": "Blk 1 Lot 2",
  "barangay_id": 1,
  "city": "Mabalacat City",
  "is_default": true
}
```

- `PUT /customer/addresses`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "address_id": 1,
  "label": "Home Updated",
  "house_street": "Blk 1 Lot 22",
  "barangay_id": 1,
  "city": "Mabalacat City",
  "is_default": false
}
```

- `PATCH /customer/addresses`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "address_id": 1
}
```

- `DELETE /customer/addresses`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "address_id": 1
}
```

### Staff (all require staff token)
- `GET /staff/deliveries`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

- `PATCH /staff/deliveries`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "order_id": 2,
  "status": "Delivered",
  "empty_received": true
}
```

- `GET /staff/availability`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

- `PATCH /staff/availability`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "availability": "Available"
}
```

### Admin (all require admin token)
- `GET /admin/users`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

- `PATCH /admin/users`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "user_id": 4,
  "status": "inactive"
}
```

- `GET /admin/staff`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

- `PATCH /admin/staff`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "staff_id": 2,
  "availability": "Unavailable"
}
```

- `GET /admin/orders`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

- `PATCH /admin/orders`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "action": "assign",
  "order_id": 2,
  "staff_id": 3,
  "notes": "Priority delivery"
}
```

- `GET /admin/products`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

- `POST /admin/products`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload:
```json
{
  "name": "LPG Tank Refill",
  "description": "Standard refill",
  "size": "11kg",
  "price_with_return": 920,
  "price_without_return": 2850,
  "stock_quantity": 100,
  "status": "available"
}
```

- `PATCH /admin/products`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload (stock):
```json
{
  "action": "stock",
  "product_id": 1,
  "stock_quantity": 120
}
```
  - Payload (status):
```json
{
  "action": "status",
  "product_id": 1,
  "status": "unavailable"
}
```

- `GET /admin/reports`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none


- `GET /admin/empty-tanks`
  - Headers:
    - `Content-Type: application/json`
    - `Authorization: Bearer <JWT_TOKEN>`
  - Payload: none

## Latest Updates (2026-04-05)

### Empty Tank Inventory (Implemented)
- Added physical empty-tank inventory tracking through `empty_tanks` table.
- Inventory increments only when delivery is completed with:
  - order status = `Delivered`
  - `empty_received = true`
  - and order items marked `return_empty = true`
- This keeps empty-return tracking operational (not cosmetic).

### New Backend Components
- Model: `backend/models/EmptyTank.php`
- Service: `backend/services/EmptyTankService.php`
- Delivery integration: `backend/services/DeliveryService.php`
  - calls empty tank recorder in delivery completion flow.

### Admin Monitoring Endpoint (New)
- `GET /api/admin/empty-tanks`
  - Auth: admin JWT required
  - Returns:
    - `empty_tanks.total_quantity`
    - `empty_tanks.by_product[]`
    - `missing_returns.count`
    - `missing_returns.records[]`

### Reports Update
- `GET /api/admin/reports` now also includes:
  - `empty_tanks`
  - `missing_returns`

### Postman Test (Admin Empty Tanks)
- URL:
  - `http://localhost/LPG-ordering-system/backend/api/admin/empty-tanks`
- Method:
  - `GET`
- Headers:
  - `Content-Type: application/json`
  - `Authorization: Bearer <ADMIN_JWT_TOKEN>`
- Body:
  - none




