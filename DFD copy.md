# Data Flow Diagram Reference

This file documents the LPG ordering system using **Yourdon/DeMarco DFD notation**.
It is intended as a chapter-ready textual DFD reference for the implemented system.

## Notation

- **External Entity**: source or destination of data outside the system
- **Process**: data transformation or business activity
- **Data Store**: persistent storage
- **Data Flow**: named movement of data between entities, processes, and stores

Text symbols used in this document:

- `[E#]` = External Entity
- `(P#)` = Process
- `D#` = Data Store
- `A -> B : Data Flow`

## System Scope

The system covers:

- customer account access
- product browsing
- cart and checkout
- order and reward processing
- rider delivery execution
- admin monitoring and management
- OTP-based registration and password reset

The DFD keeps **snapshot-based orders** and **backend-owned business truth** intact.
It reflects the implemented system, not an idealized redesign.

---

## Context Diagram

### External Entities

- `[E1] Customer`
- `[E2] Rider / Staff`
- `[E3] Admin`
- `[E4] Email Service`
- `[E5] Cloudinary`

### Main Process

- `(P0) LPG Ordering and Delivery System`

### Context-Level Data Flows

- `[E1] Customer -> (P0) LPG Ordering and Delivery System : login credentials, OTP requests, product/cart/checkout input, address input, reward redemption request, order actions`
- `(P0) LPG Ordering and Delivery System -> [E1] Customer : auth result, OTP status, product data, cart data, checkout result, order status, reward progress`

- `[E2] Rider / Staff -> (P0) LPG Ordering and Delivery System : login credentials, availability updates, delivery actions, return quantity input`
- `(P0) LPG Ordering and Delivery System -> [E2] Rider / Staff : auth result, assigned deliveries, delivery queue, delivery history, workload state`

- `[E3] Admin -> (P0) LPG Ordering and Delivery System : login credentials, product/user/order/settings/service-area actions, report/log requests, export requests`
- `(P0) LPG Ordering and Delivery System -> [E3] Admin : auth result, dashboard summaries, order data, user data, product data, service-area data, settings data, reports, logs, exports`

- `(P0) LPG Ordering and Delivery System -> [E4] Email Service : OTP email payload`
- `[E4] Email Service -> (P0) LPG Ordering and Delivery System : delivery/send result`

- `(P0) LPG Ordering and Delivery System -> [E5] Cloudinary : product image upload`
- `[E5] Cloudinary -> (P0) LPG Ordering and Delivery System : hosted image URL / upload result`

---

## Level 0 DFD

### External Entities

- `[E1] Customer`
- `[E2] Rider / Staff`
- `[E3] Admin`
- `[E4] Email Service`
- `[E5] Cloudinary`

### Processes

- `(P1) Authentication and OTP Management`
- `(P2) Customer Ordering and Checkout`
- `(P3) Delivery Execution and Return Validation`
- `(P4) Admin Operations and Monitoring`
- `(P5) Reporting, Logs, and Data Export`

### Data Stores

- `D1 Users`
- `D2 Staff Profiles`
- `D3 Email OTPs`
- `D4 Service Areas`
- `D5 Settings`
- `D6 Customer Addresses`
- `D7 Products`
- `D8 Cart Items`
- `D9 Orders`
- `D10 Order Items`
- `D11 Deliveries`
- `D12 Transactions`
- `D13 Reward Ledger`
- `D14 Cancellation Requests`
- `D15 Activity Logs`

---

## Level 0 Data Flows

### Authentication and OTP

- `[E1] Customer -> (P1) Authentication and OTP Management : login data, registration OTP request, registration data with OTP, password reset OTP request, reset data with OTP`
- `[E2] Rider / Staff -> (P1) Authentication and OTP Management : login data`
- `[E3] Admin -> (P1) Authentication and OTP Management : login data, rider creation input with OTP`

- `(P1) Authentication and OTP Management -> D1 Users : create user, validate user, update password, revoke sessions`
- `(P1) Authentication and OTP Management -> D2 Staff Profiles : create staff availability profile`
- `(P1) Authentication and OTP Management -> D3 Email OTPs : store hashed OTP, update attempts, delete verified/expired OTP`
- `(P1) Authentication and OTP Management -> [E4] Email Service : OTP message`
- `[E4] Email Service -> (P1) Authentication and OTP Management : send status`

- `(P1) Authentication and OTP Management -> [E1] Customer : auth token, registration result, reset result, generic OTP response`
- `(P1) Authentication and OTP Management -> [E2] Rider / Staff : auth token`
- `(P1) Authentication and OTP Management -> [E3] Admin : auth token, rider-creation result`

### Customer Ordering and Checkout

- `[E1] Customer -> (P2) Customer Ordering and Checkout : product query, cart actions, checkout request, address actions, reward selection, cancellation request`

- `(P2) Customer Ordering and Checkout -> D5 Settings : read delivery fee, opening/closing time`
- `(P2) Customer Ordering and Checkout -> D4 Service Areas : validate service coverage`
- `(P2) Customer Ordering and Checkout -> D6 Customer Addresses : read/write selected address`
- `(P2) Customer Ordering and Checkout -> D7 Products : read products, reserve stock`
- `(P2) Customer Ordering and Checkout -> D8 Cart Items : create/update/delete cart rows`
- `(P2) Customer Ordering and Checkout -> D9 Orders : create order snapshot, update eligible cancellation state`
- `(P2) Customer Ordering and Checkout -> D10 Order Items : create order line snapshots`
- `(P2) Customer Ordering and Checkout -> D12 Transactions : create payment row`
- `(P2) Customer Ordering and Checkout -> D13 Reward Ledger : read progress, redeem reward items`
- `(P2) Customer Ordering and Checkout -> D14 Cancellation Requests : create cancellation request`

- `(P2) Customer Ordering and Checkout -> [E1] Customer : product list, cart state, checkout summary, order confirmation, order history, reward progress`

### Delivery Execution and Return Validation

- `[E2] Rider / Staff -> (P3) Delivery Execution and Return Validation : availability update, start delivery, complete delivery, fail delivery, returned empty quantity`

- `(P3) Delivery Execution and Return Validation -> D2 Staff Profiles : update availability`
- `(P3) Delivery Execution and Return Validation -> D9 Orders : update order status, return status, returned quantity`
- `(P3) Delivery Execution and Return Validation -> D10 Order Items : read expected exchange items`
- `(P3) Delivery Execution and Return Validation -> D11 Deliveries : create assignment record, update delivery lifecycle`
- `(P3) Delivery Execution and Return Validation -> D12 Transactions : read payment status when needed`

- `(P3) Delivery Execution and Return Validation -> [E2] Rider / Staff : assigned queue, active delivery details, delivery history, action result`

### Admin Operations and Monitoring

- `[E3] Admin -> (P4) Admin Operations and Monitoring : product actions, rider/customer actions, order assignment, settings actions, service-area actions, dashboard requests`

- `(P4) Admin Operations and Monitoring -> D1 Users : read/update users`
- `(P4) Admin Operations and Monitoring -> D2 Staff Profiles : read/update rider availability`
- `(P4) Admin Operations and Monitoring -> D4 Service Areas : read/write coverage data`
- `(P4) Admin Operations and Monitoring -> D5 Settings : read/write runtime settings`
- `(P4) Admin Operations and Monitoring -> D7 Products : read/write product data`
- `(P4) Admin Operations and Monitoring -> [E5] Cloudinary : upload product image`
- `[E5] Cloudinary -> (P4) Admin Operations and Monitoring : image URL`
- `(P4) Admin Operations and Monitoring -> D9 Orders : read orders, assign workflow visibility`
- `(P4) Admin Operations and Monitoring -> D11 Deliveries : create/update rider assignment records`
- `(P4) Admin Operations and Monitoring -> D15 Activity Logs : write admin actions`

- `(P4) Admin Operations and Monitoring -> [E3] Admin : dashboard metrics, rider/customer lists, product list, order list, service-area list, settings state, action results`

### Reporting, Logs, and Export

- `[E3] Admin -> (P5) Reporting, Logs, and Data Export : report filters, log filters, backup/export request`

- `(P5) Reporting, Logs, and Data Export -> D9 Orders : read order history`
- `(P5) Reporting, Logs, and Data Export -> D11 Deliveries : read delivery history`
- `(P5) Reporting, Logs, and Data Export -> D12 Transactions : read sales/payment data`
- `(P5) Reporting, Logs, and Data Export -> D15 Activity Logs : read audit logs`
- `(P5) Reporting, Logs, and Data Export -> D1 Users : read user counts and related reporting context`
- `(P5) Reporting, Logs, and Data Export -> D7 Products : read inventory/reporting context`

- `(P5) Reporting, Logs, and Data Export -> [E3] Admin : reports, logs, SQL export, JSON export, CSV export`

---

## Level 1 Process Breakdown

## (P1) Authentication and OTP Management

### Subprocesses

- `(P1.1) Validate Login`
- `(P1.2) Issue Registration OTP`
- `(P1.3) Create Verified Account`
- `(P1.4) Issue Password Reset OTP`
- `(P1.5) Reset Password and Revoke Sessions`

### Data Flows

- `[E1] Customer -> (P1.2) Issue Registration OTP : email`
- `(P1.2) Issue Registration OTP -> D3 Email OTPs : upsert REGISTER OTP`
- `(P1.2) Issue Registration OTP -> [E4] Email Service : registration OTP email`
- `(P1.2) Issue Registration OTP -> [E1] Customer : generic OTP response`

- `[E1] Customer -> (P1.3) Create Verified Account : registration form + OTP`
- `(P1.3) Create Verified Account -> D3 Email OTPs : read/verify/delete REGISTER OTP`
- `(P1.3) Create Verified Account -> D1 Users : create customer`
- `(P1.3) Create Verified Account -> [E1] Customer : account creation result`

- `[E1] Customer -> (P1.4) Issue Password Reset OTP : email`
- `(P1.4) Issue Password Reset OTP -> D3 Email OTPs : upsert RESET OTP`
- `(P1.4) Issue Password Reset OTP -> [E4] Email Service : reset OTP email`
- `(P1.4) Issue Password Reset OTP -> [E1] Customer : generic OTP response`

- `[E1] Customer -> (P1.5) Reset Password and Revoke Sessions : email + reset OTP + new password`
- `(P1.5) Reset Password and Revoke Sessions -> D3 Email OTPs : read/verify/delete RESET OTP`
- `(P1.5) Reset Password and Revoke Sessions -> D1 Users : update password, invalidate token version`
- `(P1.5) Reset Password and Revoke Sessions -> [E1] Customer : password reset result`

---

## (P2) Customer Ordering and Checkout

### Subprocesses

- `(P2.1) Browse Products`
- `(P2.2) Manage Cart`
- `(P2.3) Manage Addresses`
- `(P2.4) Validate Checkout`
- `(P2.5) Create Order Snapshot`
- `(P2.6) Process Rewards`

### Critical Flows

- `[E1] Customer -> (P2.2) Manage Cart : product_id, quantity, purchase_type`
- `(P2.2) Manage Cart -> D7 Products : validate availability and stock`
- `(P2.2) Manage Cart -> D8 Cart Items : insert/update/delete cart rows`
- `(P2.2) Manage Cart -> [E1] Customer : updated cart state`

- `[E1] Customer -> (P2.4) Validate Checkout : selected cart_item_ids, address, date, time_slot`
- `(P2.4) Validate Checkout -> D5 Settings : read system rules`
- `(P2.4) Validate Checkout -> D4 Service Areas : confirm selected address is serviceable`
- `(P2.4) Validate Checkout -> D7 Products : reserve stock atomically`

- `(P2.5) Create Order Snapshot -> D9 Orders : insert order with delivery snapshot`
- `(P2.5) Create Order Snapshot -> D10 Order Items : insert item snapshots`
- `(P2.5) Create Order Snapshot -> D12 Transactions : insert COD transaction row`
- `(P2.5) Create Order Snapshot -> D8 Cart Items : remove purchased cart rows`
- `(P2.5) Create Order Snapshot -> [E1] Customer : order confirmation`

---

## (P3) Delivery Execution and Return Validation

### Subprocesses

- `(P3.1) Assign Delivery`
- `(P3.2) Start Delivery`
- `(P3.3) Complete Delivery`
- `(P3.4) Fail Delivery`
- `(P3.5) Evaluate Return Compliance`

### Critical Flows

- `[E3] Admin -> (P3.1) Assign Delivery : order_id, staff_id`
- `(P3.1) Assign Delivery -> D11 Deliveries : create/update assignment`
- `(P3.1) Assign Delivery -> D9 Orders : update order state to assigned flow`

- `[E2] Rider / Staff -> (P3.3) Complete Delivery : delivery completion input`
- `(P3.3) Complete Delivery -> (P3.5) Evaluate Return Compliance : returned empty quantity`
- `(P3.5) Evaluate Return Compliance -> D9 Orders : update returned_qty, return_status, delivered state`
- `(P3.3) Complete Delivery -> D11 Deliveries : set delivered_at`

- `[E2] Rider / Staff -> (P3.4) Fail Delivery : failure reason`
- `(P3.4) Fail Delivery -> D11 Deliveries : set failed_at, failure metadata`
- `(P3.4) Fail Delivery -> D9 Orders : update order status to failed`

---

## (P4) Admin Operations and Monitoring

### Subprocesses

- `(P4.1) Manage Riders and Customers`
- `(P4.2) Manage Products`
- `(P4.3) Manage Service Areas`
- `(P4.4) Manage Settings`
- `(P4.5) Monitor Orders and Dashboard`

### Critical Flows

- `[E3] Admin -> (P4.1) Manage Riders and Customers : status updates, availability updates, rider creation request`
- `(P4.1) Manage Riders and Customers -> D1 Users : update account data`
- `(P4.1) Manage Riders and Customers -> D2 Staff Profiles : update availability`

- `[E3] Admin -> (P4.2) Manage Products : product create/update/image upload`
- `(P4.2) Manage Products -> D7 Products : write product records`
- `(P4.2) Manage Products -> [E5] Cloudinary : upload product image`
- `[E5] Cloudinary -> (P4.2) Manage Products : hosted image URL`

- `[E3] Admin -> (P4.3) Manage Service Areas : add/edit/activate/deactivate area`
- `(P4.3) Manage Service Areas -> D4 Service Areas : write service area records`

- `[E3] Admin -> (P4.4) Manage Settings : change delivery fee, hours, contact data, timeout`
- `(P4.4) Manage Settings -> D5 Settings : write setting values`

- `[E3] Admin -> (P4.5) Monitor Orders and Dashboard : dashboard request, order filters, history view`
- `(P4.5) Monitor Orders and Dashboard -> D9 Orders : read order data`
- `(P4.5) Monitor Orders and Dashboard -> D11 Deliveries : read delivery data`
- `(P4.5) Monitor Orders and Dashboard -> D7 Products : read low stock data`
- `(P4.5) Monitor Orders and Dashboard -> D1 Users : read counts/status`

---

## (P5) Reporting, Logs, and Data Export

### Subprocesses

- `(P5.1) Generate Order Report`
- `(P5.2) Generate Delivery Report`
- `(P5.3) Generate Sales Report`
- `(P5.4) Read Activity Logs`
- `(P5.5) Export Database Snapshot`

### Critical Flows

- `[E3] Admin -> (P5.1) Generate Order Report : report filters`
- `(P5.1) Generate Order Report -> D9 Orders : read filtered order data`
- `(P5.1) Generate Order Report -> [E3] Admin : order report`

- `[E3] Admin -> (P5.4) Read Activity Logs : log filters`
- `(P5.4) Read Activity Logs -> D15 Activity Logs : read logs`
- `(P5.4) Read Activity Logs -> [E3] Admin : log list`

- `[E3] Admin -> (P5.5) Export Database Snapshot : export format request`
- `(P5.5) Export Database Snapshot -> D1 Users : read`
- `(P5.5) Export Database Snapshot -> D4 Service Areas : read`
- `(P5.5) Export Database Snapshot -> D5 Settings : read`
- `(P5.5) Export Database Snapshot -> D6 Customer Addresses : read`
- `(P5.5) Export Database Snapshot -> D7 Products : read`
- `(P5.5) Export Database Snapshot -> D8 Cart Items : read`
- `(P5.5) Export Database Snapshot -> D9 Orders : read`
- `(P5.5) Export Database Snapshot -> D10 Order Items : read`
- `(P5.5) Export Database Snapshot -> D11 Deliveries : read`
- `(P5.5) Export Database Snapshot -> D12 Transactions : read`
- `(P5.5) Export Database Snapshot -> D13 Reward Ledger : read`
- `(P5.5) Export Database Snapshot -> D14 Cancellation Requests : read`
- `(P5.5) Export Database Snapshot -> D15 Activity Logs : read`
- `(P5.5) Export Database Snapshot -> [E3] Admin : SQL / JSON / CSV export`

---

## DFD Balancing Notes

The DFD is balanced against the implemented system:

- OTP remains isolated in the auth layer.
- Checkout remains the hard transactional boundary.
- Stock deduction happens at checkout, not at delivery.
- Orders preserve immutable delivery snapshots.
- Rider delivery processing reads order truth and updates delivery/return state.
- Admin pages control settings and service areas separately.

---

## Short Defense Statement

You can use this wording directly:

> The system DFD follows Yourdon/DeMarco analysis by separating external entities, processes, data stores, and named data flows. The model shows that authentication, checkout, delivery execution, admin control, and reporting are distinct processes, while core data stores such as users, orders, deliveries, products, settings, and service areas support the end-to-end LPG ordering workflow.
