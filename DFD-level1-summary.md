# Proposed System Level 1 DFD Reference

This file documents the **proposed system Level 1 DFD** for the LPG Ordering System.
It focuses on the major internal processes of the automated system and keeps the current manual process separate.

The notation is kept in the **Yourdon/DeMarco structured DFD form**:

- Level 0 = one system process with external entities only
- Level 1 = main internal processes and data stores
- Level 2 = subprocess decomposition of a selected Level 1 process

---

## Current System

The current system still includes a manual LPG ordering and dispatch process.

### Current System Manual Flow

- Customer places order by phone call to the Owner
- Owner writes the order in a manual record
- Owner calls the Rider / Staff and gives manual delivery instruction
- Rider / Staff physically delivers the product to the Customer
- Customer may pay or return the empty cylinder directly to the Rider / Staff
- Rider / Staff reports delivery result back to the Owner
- Owner updates the manual record with delivered / failed status

---

## Proposed System

## Proposed System Level 1 DFD Overview

The system can be explained through **five major Level 1 processes**:

1. Authentication and OTP Management
2. Customer Ordering and Checkout
3. Delivery Execution and Return Validation
4. Admin Operations and Monitoring
5. Reporting, Logs, and Data Export

## Level 1 Process Titles

- `Process 1: Authentication and OTP Management`
- `Process 2: Customer Ordering and Checkout`
- `Process 3: Delivery Execution and Return Validation`
- `Process 4: Admin Operations and Monitoring`
- `Process 5: Reporting, Logs, and Data Export`

The real business also keeps one **manual fallback process** outside the automated system:

- Customer places order by phone call to the Owner
- Owner writes the order in a manual record
- Owner calls the Rider / Staff and gives manual delivery instruction
- Rider / Staff physically delivers the product to the Customer
- Customer may pay or return the empty cylinder directly to the Rider / Staff
- Rider / Staff reports delivery result back to the Owner
- Owner updates the manual record with delivered / failed status

---

## 1. Authentication and OTP Management

### Purpose

Controls login, registration verification, and password reset using OTP.

### External Entities

- Customer
- Rider / Staff
- Admin
- Email Service

### Data Stores

- Users
- Staff Profiles
- Email OTPs

### Main Flows

- Customer requests registration OTP
- OTP is stored and sent by email
- Customer submits OTP with registration form
- Account is created only after OTP verification
- Customer requests reset OTP
- Password is reset only after OTP verification
- Login validates credentials against the users store

### Short Defense Statement

> This process ensures that account creation and password reset happen only after verified OTP, while login uses the same secured authentication boundary.

---

## 2. Customer Ordering and Checkout

### Purpose

Handles customer product browsing, cart operations, address selection, reward usage, and final checkout.

### External Entity

- Customer

### Data Stores

- Products
- Cart Items
- Customer Addresses
- Service Areas
- Settings
- Orders
- Order Items
- Transactions
- Reward Ledger
- Cancellation Requests

### Main Flows

- Customer browses available LPG products
- Customer adds or updates cart items
- Customer manages addresses
- Checkout validates:
  - service area
  - schedule
  - settings
  - stock
- System creates:
  - order snapshot
  - order items
  - transaction record
- Reward redemption is attached during checkout

### Short Defense Statement

> This process is the transactional core of the system because it validates stock, address coverage, settings, and checkout rules before creating the final order snapshot.

---

## 3. Delivery Execution and Return Validation

### Purpose

Handles delivery execution, failure reporting, and return validation for exchange orders after rider assignment has already been made by admin operations.

### External Entities

- Rider / Staff

### Data Stores

- Staff Profiles
- Orders
- Order Items
- Deliveries
- Transactions

### Main Flows

- Rider receives already-assigned delivery work from the system
- Rider starts delivery
- Rider completes delivery or marks it failed
- Rider submits returned empty-cylinder quantity
- System evaluates return compliance for exchange orders
- System updates delivery and order status

### Short Defense Statement

> This process separates checkout truth from delivery execution, so stock remains checkout-owned while delivery manages operational status and return validation.

---

## 4. Admin Operations and Monitoring

### Purpose

Handles product, user, settings, service-area, and order-management functions.

### External Entities

- Admin
- Cloudinary

### Data Stores

- Users
- Staff Profiles
- Products
- Service Areas
- Settings
- Orders
- Deliveries
- Activity Logs

### Main Flows

- Admin manages rider and customer accounts
- Admin updates rider availability
- Admin creates and updates products
- Admin uploads product images through Cloudinary
- Admin manages service areas
- Admin changes settings such as delivery fee and operating hours
- Admin monitors orders, deliveries, and dashboard metrics

### Short Defense Statement

> This process represents the control layer of the system, where admin users manage operational scope, runtime settings, products, riders, and order assignment.

---

## 5. Reporting, Logs, and Data Export

### Purpose

Handles historical analysis, monitoring, and export functions for admin use.

### External Entity

- Admin

### Data Stores

- Orders
- Deliveries
- Transactions
- Activity Logs
- Users
- Products

### Main Flows

- Admin requests order reports
- Admin requests delivery reports
- Admin requests sales reports
- Admin reviews activity logs
- Admin downloads SQL, JSON, or CSV export

### Short Defense Statement

> This process supports administrative visibility and system documentation by reading historical records and preparing filtered reports and exports.

---

## Manual Fallback Process

### Purpose

Documents the real-world non-system workflow that still exists when the order is handled outside the application.

### External Entities

- Customer
- Owner / Manual Dispatcher
- Rider / Staff
- Manual Record / Paper Log

### Main Flows

- Customer phones the Owner and gives order details
- Owner writes the order in a manual record
- Owner phones the Rider / Staff and gives delivery instruction
- Rider / Staff delivers the LPG product to the Customer
- Customer may provide payment, empty-cylinder return, or delivery acknowledgment to the Rider / Staff
- Rider / Staff reports delivered or failed result back to the Owner
- Owner updates the manual record with final delivery status

### Short Defense Statement

> This manual process is included because it still exists operationally, but it stays outside the automated system boundary since the application does not execute or persist the phone-call workflow by itself.

---

## Proposed System Level 1 Diagram Text

```text
[Customer] -> (1) Authentication and OTP Management -> [Email Service]
[Customer] -> (2) Customer Ordering and Checkout -> [Orders / Order Items / Cart / Products / Settings / Addresses]

[Admin] -> (4) Admin Operations and Monitoring -> [Users / Products / Settings / Service Areas / Orders]
[Admin] -> (4) Admin Operations and Monitoring -> [Deliveries]
[Admin] -> (5) Reporting, Logs, and Data Export -> [Orders / Deliveries / Transactions / Logs]

[Rider / Staff] -> (3) Delivery Execution and Return Validation -> [Deliveries / Orders / Staff Profiles]
(4) Admin Operations and Monitoring -> [Cloudinary]
```

---

## Defense Version

If you need a short slide explanation, use this:

> At Level 1, the system is divided into five major processes: authentication, checkout, delivery execution, admin control, and reporting. Customers interact mainly with authentication and checkout, riders interact with delivery execution, and admins interact with control and reporting processes. Supporting external services include email for OTP and Cloudinary for product images.

Manual fallback note:

> The business also supports a manual path where the customer calls the owner, the owner records the order manually, the owner calls the rider for dispatch, the rider physically delivers the product to the customer, the customer may pay or return the empty cylinder directly to the rider, the rider reports the result back, and the owner updates the manual record. This flow is shown as an external/manual process outside the automated application boundary.
