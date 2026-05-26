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

## Current System

The current system includes an existing manual process that still happens in real operations.

It also acknowledges the **existing manual fallback process**:

  - customer places order by phone call to owner
  - owner records order details manually
  - owner manually contacts rider
  - rider physically delivers the product to the customer
  - customer may give payment, return empty cylinder, or acknowledge receipt to the rider
  - rider reports delivery result back to owner
- owner records delivered / failed result manually
- rider receives delivery instruction outside the automated system

That manual process is documented as an external/manual flow, not as a system-owned automated process.

---

## Current System Context Diagram

### External Entities

- `[E1] Customer`
- `[E2] Rider / Staff`
- `[E6] Owner / Manual Dispatcher`
- `[E7] Manual Record / Paper Log`

### Main Manual Flow

- `[E1] Customer -> [E6] Owner / Manual Dispatcher : phone order request`
- `[E6] Owner / Manual Dispatcher -> [E7] Manual Record / Paper Log : handwritten order entry`
- `[E6] Owner / Manual Dispatcher -> [E2] Rider / Staff : manual delivery instruction by phone`
- `[E2] Rider / Staff -> [E1] Customer : physical LPG delivery`
- `[E1] Customer -> [E2] Rider / Staff : payment / empty-cylinder return / delivery acknowledgment`
- `[E2] Rider / Staff -> [E6] Owner / Manual Dispatcher : delivered / failed status by phone`
- `[E6] Owner / Manual Dispatcher -> [E7] Manual Record / Paper Log : handwritten delivery status update`

---

## Proposed System

The proposed system is the automated LPG Ordering and Delivery System.

---

## Proposed System Context Diagram

  ### External Entities

  - `[E1] Customer`
  - `[E2] Rider / Staff`
  - `[E3] Admin`
  - `[E4] Email Service`
  - `[E5] Cloudinary`
  - `[E6] Owner / Manual Dispatcher`
  - `[E7] Manual Record / Paper Log`

  ### Main Process

  - `(P0) LPG Ordering and Delivery System`

  ### Context-Level Data Flows

  - `[E1] Customer -> (P0) LPG Ordering and Delivery System : login credentials, OTP requests, product/cart/checkout input, address input, reward redemption request, order actions`
  - `(P0) LPG Ordering and Delivery System -> [E1] Customer : auth result, OTP status, product data, cart data, checkout result, order status, reward progress`

  - `[E2] Rider / Staff -> (P0) LPG Ordering and Delivery System : login credentials, availability updates, delivery actions, return quantity input`
  - `(P0) LPG Ordering and Delivery System -> [E2] Rider / Staff : auth result, assigned deliveries, delivery queue, delivery history, workload state`

  - `[E3] Admin -> (P0) LPG Ordering and Delivery System : login credentials, product/user/order/settings/service-area actions, report/log requests, export requests`
  - `(P0) LPG Ordering and Delivery System -> [E3] Admin : auth result, dashboard summaries, order data, user data, product data, service-area data, settings data, reports, logs, exports`

  - `[E1] Customer -> [E6] Owner / Manual Dispatcher : phone order request`
  - `[E6] Owner / Manual Dispatcher -> [E7] Manual Record / Paper Log : handwritten order entry`
  - `[E6] Owner / Manual Dispatcher -> [E2] Rider / Staff : manual delivery instruction by phone`
  - `[E2] Rider / Staff -> [E1] Customer : physical LPG delivery`
  - `[E1] Customer -> [E2] Rider / Staff : payment / empty-cylinder return / delivery acknowledgment`
  - `[E2] Rider / Staff -> [E6] Owner / Manual Dispatcher : delivered / failed status by phone`
  - `[E6] Owner / Manual Dispatcher -> [E7] Manual Record / Paper Log : handwritten delivery status update`

  - `(P0) LPG Ordering and Delivery System -> [E4] Email Service : OTP email payload`
  - `[E4] Email Service -> (P0) LPG Ordering and Delivery System : delivery/send result`

  - `(P0) LPG Ordering and Delivery System -> [E5] Cloudinary : product image upload`
  - `[E5] Cloudinary -> (P0) LPG Ordering and Delivery System : hosted image URL / upload result`

  ---

## Proposed System Level 0 DFD

  ### External Entities

  - `[E1] Customer`
  - `[E2] Rider / Staff`
  - `[E3] Admin`
  - `[E4] Email Service`
  - `[E5] Cloudinary`
  - `[E6] Owner / Manual Dispatcher`
  - `[E7] Manual Record / Paper Log`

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
- `(P1) Authentication and OTP Management -> D2 Staff Profiles : staff availability profile data`
- `(P1) Authentication and OTP Management -> D3 Email OTPs : OTP record data`
  - `(P1) Authentication and OTP Management -> [E4] Email Service : OTP message`
  - `[E4] Email Service -> (P1) Authentication and OTP Management : send status`

  - `(P1) Authentication and OTP Management -> [E1] Customer : auth token, registration result, reset result, generic OTP response`
  - `(P1) Authentication and OTP Management -> [E2] Rider / Staff : auth token`
  - `(P1) Authentication and OTP Management -> [E3] Admin : auth token, rider-creation result`

  ### Customer Ordering and Checkout

  - `[E1] Customer -> (P2) Customer Ordering and Checkout : product query, cart actions, checkout request, address actions, reward selection, cancellation request`

- `(P2) Customer Ordering and Checkout -> D5 Settings : delivery fee and operating-hours data`
- `(P2) Customer Ordering and Checkout -> D4 Service Areas : service-area coverage data`
- `(P2) Customer Ordering and Checkout -> D6 Customer Addresses : selected address data`
- `(P2) Customer Ordering and Checkout -> D7 Products : product and reserved-stock data`
- `(P2) Customer Ordering and Checkout -> D8 Cart Items : cart item data`
- `(P2) Customer Ordering and Checkout -> D9 Orders : order snapshot and cancellation-state data`
- `(P2) Customer Ordering and Checkout -> D10 Order Items : order item snapshot data`
- `(P2) Customer Ordering and Checkout -> D12 Transactions : payment transaction data`
- `(P2) Customer Ordering and Checkout -> D13 Reward Ledger : reward progress and redemption data`
- `(P2) Customer Ordering and Checkout -> D14 Cancellation Requests : cancellation request data`

  - `(P2) Customer Ordering and Checkout -> [E1] Customer : product list, cart state, checkout summary, order confirmation, order history, reward progress`

  ### Delivery Execution and Return Validation

- `[E2] Rider / Staff -> (P3) Delivery Execution and Return Validation : availability data, delivery action data, returned quantity data`

- `(P3) Delivery Execution and Return Validation -> D2 Staff Profiles : staff availability data`
- `(P3) Delivery Execution and Return Validation -> D9 Orders : order status, return status, and returned-quantity data`
- `(P3) Delivery Execution and Return Validation -> D10 Order Items : exchange item reference data`
- `(P3) Delivery Execution and Return Validation -> D11 Deliveries : delivery assignment and lifecycle data`
- `(P3) Delivery Execution and Return Validation -> D12 Transactions : payment status data`

  - `(P3) Delivery Execution and Return Validation -> [E2] Rider / Staff : assigned queue, active delivery details, delivery history, action result`

  ### Admin Operations and Monitoring

- `[E3] Admin -> (P4) Admin Operations and Monitoring : product management data, user management data, order assignment data, settings data, service-area data, dashboard request`

- `(P4) Admin Operations and Monitoring -> D1 Users : user account data`
- `(P4) Admin Operations and Monitoring -> D2 Staff Profiles : rider availability data`
- `(P4) Admin Operations and Monitoring -> D4 Service Areas : service-area coverage data`
- `(P4) Admin Operations and Monitoring -> D5 Settings : runtime settings data`
- `(P4) Admin Operations and Monitoring -> D7 Products : product master data`
- `(P4) Admin Operations and Monitoring -> [E5] Cloudinary : upload product image`
- `[E5] Cloudinary -> (P4) Admin Operations and Monitoring : image URL`
- `(P4) Admin Operations and Monitoring -> D9 Orders : order workflow data`
- `(P4) Admin Operations and Monitoring -> D11 Deliveries : rider assignment data`
- `(P4) Admin Operations and Monitoring -> D15 Activity Logs : admin activity-log data`

  - `(P4) Admin Operations and Monitoring -> [E3] Admin : dashboard metrics, rider/customer lists, product list, order list, service-area list, settings state, action results`

  ### Reporting, Logs, and Export

- `[E3] Admin -> (P5) Reporting, Logs, and Data Export : report-filter data, log-filter data, export request`

- `(P5) Reporting, Logs, and Data Export -> D9 Orders : order history data`
- `(P5) Reporting, Logs, and Data Export -> D11 Deliveries : delivery history data`
- `(P5) Reporting, Logs, and Data Export -> D12 Transactions : sales and payment data`
- `(P5) Reporting, Logs, and Data Export -> D15 Activity Logs : audit-log data`
- `(P5) Reporting, Logs, and Data Export -> D1 Users : user count and reporting context data`
- `(P5) Reporting, Logs, and Data Export -> D7 Products : inventory and reporting context data`

  - `(P5) Reporting, Logs, and Data Export -> [E3] Admin : reports, logs, SQL export, JSON export, CSV export`

  ### Existing Manual Fallback Flow

  - `[E1] Customer -> [E6] Owner / Manual Dispatcher : phone order details`
  - `[E6] Owner / Manual Dispatcher -> [E7] Manual Record / Paper Log : handwritten order details`
  - `[E6] Owner / Manual Dispatcher -> [E2] Rider / Staff : rider call and manual assignment`
  - `[E2] Rider / Staff -> [E1] Customer : delivered LPG product`
  - `[E1] Customer -> [E2] Rider / Staff : payment / returned empty cylinder / acknowledgment`
  - `[E2] Rider / Staff -> [E6] Owner / Manual Dispatcher : delivery result / failure update`
  - `[E6] Owner / Manual Dispatcher -> [E7] Manual Record / Paper Log : handwritten delivered / failed status`

  This fallback flow exists operationally but does not pass through the system database unless staff later encode the order separately.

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

  ### Manual Operational Note

  - The real-world business still supports a manual path:
    - customer phones the owner
    - owner writes the order in a manual record
    - owner phones the rider
    - rider delivers the LPG product to the customer manually
    - customer may pay or return an empty cylinder directly to the rider
    - rider reports delivery result back to the owner
    - owner updates the manual record with delivered / failed status
    - rider performs delivery instruction manually
  - That path is outside `(P3)` unless an order is entered into the system first.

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
