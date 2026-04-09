# AJ Trading Backend - Handoff Context

## Current Scope
- Backend-first implementation for the AJ Trading LPG ordering and delivery system.
- Local PHP + MySQL architecture under XAMPP.
- Customer flows use canonical resource routes.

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

## Backend Foundation

### Config
- `backend/config/database.php`
- `backend/config/env.php`

### Helpers
- `backend/helpers/constants.php`
- `backend/helpers/response.php`
- `backend/helpers/utils.php`

### Middleware
- `backend/middleware/auth_jwt.php`
- `backend/middleware/role_check.php`
- `backend/middleware/validation.php`

## Models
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
- `backend/models/Report.php`
- `backend/models/ActivityLog.php`
- `backend/models/PasswordReset.php`
- `backend/models/EmptyTank.php`
- `backend/models/SystemInfo.php`

## Services
- `backend/services/AuthService.php`
- `backend/services/TokenService.php`
- `backend/services/UserService.php`
- `backend/services/ProductService.php`
- `backend/services/OrderService.php`
- `backend/services/DeliveryService.php`
- `backend/services/CartService.php`
- `backend/services/AddressService.php`
- `backend/services/RewardService.php`
- `backend/services/ReportService.php`
- `backend/services/AdminService.php`
- `backend/services/TransactionService.php`
- `backend/services/LogService.php`
- `backend/services/EmptyTankService.php`
- `backend/services/SystemInfoService.php`

## API Endpoints

### System
- `GET /api/`

### Auth
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `POST /api/auth/forgot_password`
- `POST /api/auth/reset_password`

### Customer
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
- `POST /api/orders/{id}/cancel`
- `POST /api/orders/{id}/reorder`
- `GET /api/profile`
- `PUT /api/profile`
- `PUT /api/profile/password`
- `GET /api/addresses`
- `POST /api/addresses`
- `PUT /api/addresses/{id}`
- `DELETE /api/addresses/{id}`
- `PATCH /api/addresses/{id}/default`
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
- `GET /api/admin/activity-logs`
- `GET /api/admin/products`
- `POST /api/admin/products`
- `PATCH /api/admin/products`
- `GET /api/admin/users`
- `PATCH /api/admin/users`
- `GET /api/admin/staff`
- `PATCH /api/admin/staff`
- `GET /api/admin/empty-tanks`
- `GET /api/admin/reports`
- `GET /api/admin/reports/orders`
- `GET /api/admin/reports/deliveries`
- `GET /api/admin/reports/sales`
- `GET /api/admin/tanks/missing`

## Auth Notes
- JWT generation and verification are implemented.
- Token payload includes:
  - `sub`
  - `role`
  - `token_version`
  - standard timing claims
- Bearer-token middleware enforcement is active.
- `token_version` invalidation is used for logout and password change/reset flows.
- `reset_required` is enforced during login validation.

## Customer Notes
- Canonical customer order entry is restricted to:
  - `POST /api/orders/buy-now`
  - `POST /api/orders/checkout`
  - `POST /api/orders/{id}/reorder`
- Order creation flow includes:
  - customer and address validation
  - service-area validation
  - order total computation
  - order and order-item creation
  - cart clear on checkout only
- Reorder creates a fresh order from the old order's items. It does not clone the old order row.
- Profile updates only allow:
  - `name`
  - `contact_number`
- Password change:
  - verifies current password
  - hashes new password
  - increments `token_version`
- Address rules enforced:
  - cannot delete the last remaining address
  - only one default address at a time
  - `barangay_id` must be valid and active
- Reward logic is service-owned.
- Reward progress and history are exposed under `/api/customer/rewards`.
- Reward freebies are not copied into reorder flow.

## Staff Notes
- Staff delivery flow is:
  - assign -> start -> complete
- `Assigned` means the order already belongs to the selected staff.
- No separate `accept` lifecycle step exists.
- Staff availability supports:
  - `Available`
  - `Unavailable`

## Admin Notes
- Admin assigns orders through:
  - `POST /api/admin/assign-order`
- Admin reports support optional date filters:
  - `start_date=YYYY-MM-DD`
  - `end_date=YYYY-MM-DD`
- Admin activity logs support optional filters:
  - `user_id`
  - `start_date=YYYY-MM-DD`
  - `end_date=YYYY-MM-DD`
- Empty tank monitoring is exposed via:
  - `GET /api/admin/empty-tanks`
  - `GET /api/admin/tanks/missing`

## Order Lifecycle
- `orders` is the source of truth for lifecycle state.
- Order lifecycle is enforced in `OrderService`:
  - `Pending -> Assigned`
  - `Pending -> Cancelled`
  - `Assigned -> Out for Delivery`
  - `Assigned -> Cancelled`
  - `Out for Delivery -> Delivered`
- Forbidden transitions are rejected:
  - `Pending -> Out for Delivery`
  - `Pending -> Delivered`
  - `Delivered -> *`
  - route-driven direct status mutation
- Customer cancellation is:
  - `POST /api/orders/{id}/cancel`
  - allowed for `Pending` and `Assigned`
  - blocked for `Out for Delivery` and `Delivered`
- Stock is reduced when an order transitions to `Out for Delivery`.

## Transaction and Payment Behavior
- COD transaction creation is integrated with order creation.
- Payment is confirmed on successful delivery completion.
- Transaction fields used in delivery confirmation:
  - `payment_status`
  - `confirmed_by`
  - `confirmed_at`

## Logging
- Order status changes are logged.
- Password reset actions are logged.
- Admin activity log exposure is available.

## Database Alignment
- `database/aj_trading.sql` matches the current lifecycle model.
- Current expected order status enum:
  - `Pending`
  - `Assigned`
  - `Out for Delivery`
  - `Delivered`
  - `Cancelled`
- Current expected `deliveries` fields include:
  - `assigned_at`
  - `started_at`
  - `delivered_at`
- `accepted_at` is no longer part of the schema.
- Existing live databases still need migration if they were created before the lifecycle cleanup.

## Runtime Context
- Backend environment file: `backend/.env`
- Frontend API base URL currently targets:
  - `http://localhost/LPG-ordering-system/backend/api`

## Common Headers
- `Content-Type: application/json`
- `Authorization: Bearer <JWT_TOKEN>` for protected routes

## Payload Templates

### Auth

#### Login
`POST /api/auth/login`
```json
{
  "email": "user@email.com",
  "password": "Password123!"
}
```

#### Register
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

#### Logout
`POST /api/auth/logout`
- Payload: none

#### Me
`GET /api/auth/me`
- Payload: none

### Customer

#### Get Products
`GET /api/products`
- Payload: none

#### Get Product
`GET /api/products/{id}`
- Payload: none

#### Get Cart
`GET /api/cart`
- Payload: none

#### Add To Cart
`POST /api/cart`
```json
{
  "product_id": 2,
  "quantity": 1,
  "return_empty": true
}
```

#### Update Cart
`PUT /api/cart`
```json
{
  "product_id": 2,
  "quantity": 2,
  "return_empty": false
}
```

#### Remove From Cart
`DELETE /api/cart`
```json
{
  "product_id": 2
}
```

#### Get Orders
`GET /api/orders`
- Payload: none

#### Get Order
`GET /api/orders/{id}`
- Payload: none

#### Checkout
`POST /api/orders/checkout`
```json
{
  "address_id": 1,
  "time_slot": "Morning"
}
```

#### Buy Now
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

#### Reorder
`POST /api/orders/12/reorder`
```json
{
  "time_slot": "Afternoon",
  "address_id": 3
}
```

#### Cancel Order
`POST /api/orders/12/cancel`
```json
{}
```

#### Get Profile
`GET /api/profile`
- Payload: none

#### Update Profile
`PUT /api/profile`
```json
{
  "name": "Juan Dela Cruz",
  "contact_number": "09171234567"
}
```

#### Change Password
`PUT /api/profile/password`
```json
{
  "current_password": "OldPassword123!",
  "new_password": "NewPassword123!"
}
```

#### Get Addresses
`GET /api/addresses`
- Payload: none

#### Create Address
`POST /api/addresses`
```json
{
  "label": "Home",
  "house_street": "Blk 3 Lot 12, Sto Nino St.",
  "barangay_id": 1,
  "city": "Mabalacat City",
  "is_default": true
}
```

#### Update Address
`PUT /api/addresses/1`
```json
{
  "label": "Home",
  "house_street": "Updated street",
  "barangay_id": 1,
  "city": "Mabalacat City",
  "is_default": false
}
```

#### Delete Address
`DELETE /api/addresses/1`
- Payload: none

#### Set Default Address
`PATCH /api/addresses/1/default`
- Payload: none

#### Reward History
`GET /api/customer/rewards/history`
- Payload: none

#### Reward Progress
`GET /api/customer/rewards/progress`
- Payload: none

### Staff

#### Get Deliveries
`GET /api/staff/deliveries`
- Payload: none

#### Start Delivery
`POST /api/staff/start`
```json
{
  "order_id": 2
}
```

#### Complete Delivery
`POST /api/staff/complete`
```json
{
  "order_id": 2,
  "empty_received": true
}
```

#### Get Availability
`GET /api/staff/availability`
- Payload: none

#### Update Availability
`PATCH /api/staff/availability`
```json
{
  "availability": "Available"
}
```

### Admin

#### Get Orders
`GET /api/admin/orders`
- Payload: none

#### Assign Order
`POST /api/admin/assign-order`
```json
{
  "order_id": 2,
  "staff_id": 3,
  "notes": "Priority delivery"
}
```

#### Get Deliveries
`GET /api/admin/deliveries`
- Payload: none

#### Get Activity Logs
`GET /api/admin/activity-logs?user_id=2&start_date=2026-04-01&end_date=2026-04-09`
- Payload: none

#### Get Reports Summary
`GET /api/admin/reports`
- Payload: none

#### Get Orders Report
`GET /api/admin/reports/orders?start_date=2026-04-01&end_date=2026-04-09`
- Payload: none

#### Get Deliveries Report
`GET /api/admin/reports/deliveries?start_date=2026-04-01&end_date=2026-04-09`
- Payload: none

#### Get Sales Report
`GET /api/admin/reports/sales?start_date=2026-04-01&end_date=2026-04-09`
- Payload: none

#### Get Empty Tanks
`GET /api/admin/empty-tanks`
- Payload: none

#### Get Missing Tanks
`GET /api/admin/tanks/missing`
- Payload: none

#### Get Products
`GET /api/admin/products`
- Payload: none

#### Create Product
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

#### Update Product Stock
`PATCH /api/admin/products`
```json
{
  "action": "stock",
  "product_id": 1,
  "stock_quantity": 120
}
```

#### Update Product Status
`PATCH /api/admin/products`
```json
{
  "action": "status",
  "product_id": 1,
  "status": "unavailable"
}
```

#### Get Users
`GET /api/admin/users`
- Payload: none

#### Update User Status
`PATCH /api/admin/users`
```json
{
  "user_id": 4,
  "status": "inactive"
}
```

#### Get Staff
`GET /api/admin/staff`
- Payload: none

#### Update Staff Availability
`PATCH /api/admin/staff`
```json
{
  "staff_id": 2,
  "availability": "Unavailable"
}
```
