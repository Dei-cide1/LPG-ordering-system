# AJ Trading Backend - Handoff Context (Completed Work Only)

## Project Path
- `/home/Deicide/Desktop/WebDev/aj-trading-system`

## Folder Structure
```text
aj-trading-system/
├── backend/
│   ├── .env
│   ├── api/
│   │   ├── auth/
│   │   │   ├── forgot_password.php
│   │   │   ├── login.php
│   │   │   ├── logout.php
│   │   │   ├── register.php
│   │   │   └── reset_password.php
│   │   ├── customer/
│   │   │   ├── orders.php
│   │   │   └── products.php
│   │   └── index.php
│   ├── config/
│   │   ├── database.php
│   │   └── env.php
│   ├── helpers/
│   │   ├── constants.php
│   │   ├── response.php
│   │   └── utils.php
│   ├── middleware/
│   │   ├── auth_jwt.php
│   │   ├── role_check.php
│   │   └── validation.php
│   ├── models/
│   │   ├── ActivityLog.php
│   │   ├── Address.php
│   │   ├── CartItem.php
│   │   ├── Delivery.php
│   │   ├── Order.php
│   │   ├── OrderItem.php
│   │   ├── PasswordReset.php
│   │   ├── Product.php
│   │   ├── Reward.php
│   │   ├── ServiceArea.php
│   │   ├── SystemInfo.php
│   │   ├── Transaction.php
│   │   └── User.php
│   └── services/
│       ├── AddressService.php
│       ├── AuthService.php
│       ├── CartService.php
│       ├── DeliveryService.php
│       ├── LogService.php
│       ├── OrderService.php
│       ├── ProductService.php
│       ├── RewardService.php
│       ├── SystemInfoService.php
│       ├── TokenService.php
│       └── TransactionService.php
└── HANDOFF.md
```

## Current Scope
- Backend-first implementation for AJ Trading LPG ordering/delivery system.
- Localhost-compatible PHP + MySQL architecture.

## Architecture Rules Applied
- Request flow is enforced as:
  - `request -> middleware -> service -> model -> response`
- API layer does not execute raw SQL.
- Business rules are implemented in services.
- Models are query/data-access focused.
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
- `GET /api/index.php`

### Auth
- `POST /api/auth/register.php`
- `POST /api/auth/login.php`
- `POST /api/auth/logout.php`
- `POST /api/auth/forgot_password.php`
- `POST /api/auth/reset_password.php`

### Customer
- `GET /api/customer/products.php`
- `POST /api/customer/orders.php`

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
- Order creation includes:
  - customer/address validation
  - service-area validation
  - order total computation
  - order creation and order-items insertion
  - cart-clear on cart checkout flow
- Order status transitions enforced:
  - `Pending -> Assigned -> Out for Delivery -> Delivered`
- Stock handling integrated:
  - stock reduction occurs on `Out for Delivery` transition
- Delivery rules integrated:
  - assignment checks
  - queue enforcement
  - single active `Out for Delivery` per staff
  - empty tank return tracking on completion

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
  - `backend/services/RewardService.php` provides `shouldApplyReward(int $customerId): bool`
  - logic checks delivered-order count and applies modulo rule on completed orders.
- `OrderService` currently contains `addFreeSoap(...)` integration in order flow:
  - free-soap product auto-resolution/creation
  - zero-value order item insertion when reward condition is met.

## Runtime Context
- Environment file present: `backend/.env`
- API has been used locally under localhost URL patterns.
