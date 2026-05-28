  # Data Flow Diagram Reference

  This file documents the LPG ordering system using **Yourdon/DeMarco-style DFD notation**.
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

This document follows **structured DFD conventions**:

- Context Diagram / Level 0:
  - one system process only
  - external entities only
  - no data stores
- Level 1:
  - major internal system processes
  - main data stores
- Level 2:
  - decomposition of a selected Level 1 process into subprocesses

For DFD correctness, the notation is kept in the **Yourdon/DeMarco structured-analysis form**.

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

## Current System Manual Workflow

### External Entities

- `[E1] Customer`
- `[E2] Rider / Staff`
- `[E6] Owner / Manual Dispatcher`
- `[E7] Manual Record / Paper Log`

  ### Main Manual Flow

  - `[E1] Customer -> [E6] Owner / Manual Dispatcher : Phone Order Request`
  - `[E6] Owner / Manual Dispatcher -> [E7] Manual Record / Paper Log : Handwritten Order Entry`
  - `[E6] Owner / Manual Dispatcher -> [E2] Rider / Staff : Manual Delivery Instruction`
  - `[E2] Rider / Staff -> [E1] Customer : Physical LPG Delivery`
  - `[E1] Customer -> [E2] Rider / Staff : Payment / Empty-Cylinder Return / Delivery Acknowledgment`
  - `[E2] Rider / Staff -> [E6] Owner / Manual Dispatcher : Delivered / Failed Status`
  - `[E6] Owner / Manual Dispatcher -> [E7] Manual Record / Paper Log : Handwritten Delivery Status Update`

---

## Proposed System

The proposed system is the automated LPG Ordering and Delivery System.

---

## Proposed System Context Diagram (Level 0)

  ### External Entities

  - `[E1] Customer`
  - `[E2] Rider / Staff`
  - `[E3] Admin`
  - `[E4] Email Service`
  - `[E5] Cloudinary`
  ### Main Process

  - `(P0) LPG Ordering and Delivery System`

  ### Context-Level Data Flows

  - `[E1] Customer -> (P0) LPG Ordering and Delivery System : Login Credentials, OTP Requests, Product/Cart/Checkout Input, Address Input, Reward Redemption Request, Order Actions`
  - `(P0) LPG Ordering and Delivery System -> [E1] Customer : Auth Result, OTP Status, Product Data, Cart Data, Checkout Result, Order Status, Reward Progress`

  - `[E2] Rider / Staff -> (P0) LPG Ordering and Delivery System : Login Credentials, Availability Data, Delivery Action Data, Return-Quantity Data`
  - `(P0) LPG Ordering and Delivery System -> [E2] Rider / Staff : Auth Result, Assigned Deliveries, Delivery Queue, Delivery History, Workload State`

  - `[E3] Admin -> (P0) LPG Ordering and Delivery System : Login Credentials, Product/User/Order/Settings/Service-Area Actions, Report/Log Requests, Export Requests`
  - `(P0) LPG Ordering and Delivery System -> [E3] Admin : Auth Result, Dashboard Summaries, Order Data, User Data, Product Data, Service-Area Data, Settings Data, Reports, Logs, Exports`

  - `(P0) LPG Ordering and Delivery System -> [E4] Email Service : OTP Email Payload`
  - `[E4] Email Service -> (P0) LPG Ordering and Delivery System : Delivery/Send Result`

  - `(P0) LPG Ordering and Delivery System -> [E5] Cloudinary : Product Image Upload`
  - `[E5] Cloudinary -> (P0) LPG Ordering and Delivery System : Hosted Image URL / Upload Result`

  ---

## Proposed System Level 1 DFD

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

  ### Level 1 Process Titles

  - `Process 1: Authentication and OTP Management`
  - `Process 2: Customer Ordering and Checkout`
  - `Process 3: Delivery Execution and Return Validation`
  - `Process 4: Admin Operations and Monitoring`
  - `Process 5: Reporting, Logs, and Data Export`

  ### Data Stores

  - `D1 Users`
  - `D2 Staff Profiles`
  - `D3 Email OTPs`
  - `D4 Service Areas`
  - `D5 Settings (incl. References)`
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
  - `D16 Rate Limits`

  ---

  ## Proposed System Level 1 Data Flows

  ### Single Figure / Unified Data Flows

  - `[E1] Customer -> (P1) Authentication and OTP Management : Login Data, Registration OTP Request, Registration Data with OTP, Password Reset OTP Request, Reset Data with OTP`
  - `[E2] Rider / Staff -> (P1) Authentication and OTP Management : Login Data`
  - `[E3] Admin -> (P1) Authentication and OTP Management : Login Data, Rider Creation Input with OTP`
  - `(P1) Authentication and OTP Management -> D1 Users : User Account and Session Data`
  - `(P1) Authentication and OTP Management -> D2 Staff Profiles : Staff Availability Profile Data`
  - `(P1) Authentication and OTP Management -> D3 Email OTPs : OTP Record Data`
  - `(P1) Authentication and OTP Management -> D16 Rate Limits : IP and Request Tracking Data`
  - `(P1) Authentication and OTP Management -> [E4] Email Service : OTP Message`
  - `[E4] Email Service -> (P1) Authentication and OTP Management : Send Status`
  - `(P1) Authentication and OTP Management -> [E1] Customer : Auth Token, Registration Result, Reset Result, Generic OTP Response`
  - `(P1) Authentication and OTP Management -> [E2] Rider / Staff : Auth Token`
  - `(P1) Authentication and OTP Management -> [E3] Admin : Auth Token, Rider-Creation Result`

  - `[E1] Customer -> (P2) Customer Ordering and Checkout : Product Query, Cart Action Data, Checkout Request, Address Action Data, Reward Selection Data, Cancellation Request`
  - `(P2) Customer Ordering and Checkout -> D5 Settings : Delivery Fee and Operating-Hours Data`
  - `(P2) Customer Ordering and Checkout -> D4 Service Areas : Service-Area Coverage Data`
  - `(P2) Customer Ordering and Checkout -> D6 Customer Addresses : Selected Address Data`
  - `(P2) Customer Ordering and Checkout -> D7 Products : Product and Reserved-Stock Data`
  - `(P2) Customer Ordering and Checkout -> D8 Cart Items : Cart Item Data`
  - `(P2) Customer Ordering and Checkout -> D9 Orders : Order Snapshot and Cancellation-State Data`
  - `(P2) Customer Ordering and Checkout -> D10 Order Items : Order Item Snapshot Data`
  - `(P2) Customer Ordering and Checkout -> D12 Transactions : Payment Transaction Data`
  - `(P2) Customer Ordering and Checkout -> D13 Reward Ledger : Reward Progress and Redemption Data`
  - `(P2) Customer Ordering and Checkout -> D14 Cancellation Requests : Cancellation Request Data`
  - `(P2) Customer Ordering and Checkout -> [E1] Customer : Product List, Cart State, Checkout Summary, Order Confirmation, Order History, Reward Progress`

  - `[E2] Rider / Staff -> (P3) Delivery Execution and Return Validation : Availability Data, Delivery Action Data, Returned Quantity Data`
  - `(P3) Delivery Execution and Return Validation -> D2 Staff Profiles : Staff Availability Data`
  - `(P3) Delivery Execution and Return Validation -> D9 Orders : Order Status, Return Status, and Returned-Quantity Data`
  - `(P3) Delivery Execution and Return Validation -> D10 Order Items : Exchange Item Reference Data`
  - `(P3) Delivery Execution and Return Validation -> D11 Deliveries : Delivery Assignment and Lifecycle Data`
  - `(P3) Delivery Execution and Return Validation -> D12 Transactions : Payment Status Data`
  - `(P3) Delivery Execution and Return Validation -> [E2] Rider / Staff : Assigned Queue, Active Delivery Details, Delivery History, Action Result`

  - `[E3] Admin -> (P4) Admin Operations and Monitoring : Product Management Data, User Management Data, Order Assignment Data, Settings Data, Service-Area Data, Dashboard Query Data`
  - `(P4) Admin Operations and Monitoring -> D1 Users : User Account Data`
  - `(P4) Admin Operations and Monitoring -> D2 Staff Profiles : Rider Availability Data`
  - `(P4) Admin Operations and Monitoring -> D4 Service Areas : Service-Area Coverage Data`
  - `(P4) Admin Operations and Monitoring -> D5 Settings : Runtime Settings Data`
  - `(P4) Admin Operations and Monitoring -> D7 Products : Product Master Data`
  - `(P4) Admin Operations and Monitoring -> [E5] Cloudinary : Product Image Payload`
  - `[E5] Cloudinary -> (P4) Admin Operations and Monitoring : Image URL`
  - `(P4) Admin Operations and Monitoring -> D9 Orders : Order Workflow Data`
  - `(P4) Admin Operations and Monitoring -> D11 Deliveries : Rider Assignment Data`
  - `(P4) Admin Operations and Monitoring -> D15 Activity Logs : Admin Activity-Log Data`
  - `(P4) Admin Operations and Monitoring -> [E3] Admin : Dashboard Metrics, Rider/Customer Lists, Product List, Order List, Service-Area List, Settings State, Action Results`

  - `[E3] Admin -> (P5) Reporting, Logs, and Data Export : Report-Filter Data, Log-Filter Data, Export Request`
  - `(P5) Reporting, Logs, and Data Export -> D9 Orders : Order History Data`
  - `(P5) Reporting, Logs, and Data Export -> D11 Deliveries : Delivery History Data`
  - `(P5) Reporting, Logs, and Data Export -> D12 Transactions : Sales and Payment Data`
  - `(P5) Reporting, Logs, and Data Export -> D15 Activity Logs : Audit-Log Data`
  - `(P5) Reporting, Logs, and Data Export -> D1 Users : User Count and Reporting Context Data`
  - `(P5) Reporting, Logs, and Data Export -> D7 Products : Inventory and Reporting Context Data`
  - `(P5) Reporting, Logs, and Data Export -> [E3] Admin : Reports, Logs, SQL Export, JSON Export, CSV Export`

  ---

  ## Proposed System Level 2 DFD

  ### Level 2 Process Titles

  - `Level 2 of Process 1: Authentication and OTP Management`
  - `Level 2 of Process 2: Customer Ordering and Checkout`
  - `Level 2 of Process 3: Delivery Execution and Return Validation`
  - `Level 2 of Process 4: Admin Operations and Monitoring`
  - `Level 2 of Process 5: Reporting, Logs, and Data Export`

  ## Level 2 of Process 1: Authentication and OTP Management

  ### Subprocesses

  - `(P1.1) Validate Login`
  - `(P1.2) Issue Registration OTP`
  - `(P1.3) Create Verified Account`
  - `(P1.4) Issue Password Reset OTP`
  - `(P1.5) Reset Password and Revoke Sessions`

  ### Data Flows

  - `[E1] Customer -> (P1.2) Issue Registration OTP : Email Data`
  - `(P1.2) Issue Registration OTP -> D3 Email OTPs : Registration OTP Record`
  - `(P1.2) Issue Registration OTP -> [E4] Email Service : Registration OTP Email`
  - `(P1.2) Issue Registration OTP -> [E1] Customer : Generic OTP Response`

  - `[E1] Customer -> (P1.3) Create Verified Account : Registration Form Data + OTP`
  - `(P1.3) Create Verified Account -> D3 Email OTPs : Registration OTP Verification Data`
  - `(P1.3) Create Verified Account -> D1 Users : Verified Customer Account Data`
  - `(P1.3) Create Verified Account -> [E1] Customer : Account Creation Result`

  - `[E1] Customer -> (P1.4) Issue Password Reset OTP : Email Data`
  - `(P1.4) Issue Password Reset OTP -> D3 Email OTPs : Reset OTP Record`
  - `(P1.4) Issue Password Reset OTP -> [E4] Email Service : Reset OTP Email`
  - `(P1.4) Issue Password Reset OTP -> [E1] Customer : Generic OTP Response`

  - `[E1] Customer -> (P1.5) Reset Password and Revoke Sessions : Email Data + Reset OTP + New Password`
  - `(P1.5) Reset Password and Revoke Sessions -> D3 Email OTPs : Reset OTP Verification Data`
  - `(P1.5) Reset Password and Revoke Sessions -> D1 Users : Updated Password and Token-Version Data`
  - `(P1.5) Reset Password and Revoke Sessions -> [E1] Customer : Password Reset Result`

  ---

## Level 2 of Process 2: Customer Ordering and Checkout

  ### Subprocesses

  - `(P2.1) Browse Products`
  - `(P2.2) Manage Cart`
  - `(P2.3) Manage Addresses`
  - `(P2.4) Validate Checkout`
  - `(P2.5) Create Order Snapshot`
  - `(P2.6) Process Rewards`

  ### Critical Flows

  - `[E1] Customer -> (P2.2) Manage Cart : Product ID, Quantity, Purchase Type Data`
  - `(P2.2) Manage Cart -> D7 Products : Product Availability and Stock Data`
  - `(P2.2) Manage Cart -> D8 Cart Items : Cart Row Data`
  - `(P2.2) Manage Cart -> [E1] Customer : Updated Cart State`

  - `[E1] Customer -> (P2.4) Validate Checkout : Selected Cart Item IDs, Address, Date, Time Slot Data`
  - `(P2.4) Validate Checkout -> D5 Settings : System-Rule Data`
  - `(P2.4) Validate Checkout -> D4 Service Areas : Serviceability Data`
  - `(P2.4) Validate Checkout -> D7 Products : Reserved-Stock Data`

  - `(P2.5) Create Order Snapshot -> D9 Orders : Order Record with Delivery Snapshot`
  - `(P2.5) Create Order Snapshot -> D10 Order Items : Item Snapshot Data`
  - `(P2.5) Create Order Snapshot -> D12 Transactions : COD Transaction Data`
  - `(P2.5) Create Order Snapshot -> D8 Cart Items : Purchased-Cart Removal Data`
  - `(P2.5) Create Order Snapshot -> [E1] Customer : Order Confirmation`

  ---

## Level 2 of Process 3: Delivery Execution and Return Validation

  ### Subprocesses

  - `(P3.1) Start Delivery`
  - `(P3.2) Complete Delivery`
  - `(P3.3) Fail Delivery`
  - `(P3.4) Evaluate Return Compliance`

  ### Critical Flows

  - `[E2] Rider / Staff -> (P3.1) Start Delivery : Delivery Start Data`
  - `(P3.1) Start Delivery -> D11 Deliveries : Delivery-Start Data`

  - `[E2] Rider / Staff -> (P3.2) Complete Delivery : Delivery Completion Data`
  - `(P3.2) Complete Delivery -> (P3.4) Evaluate Return Compliance : Returned Empty Quantity Data`
  - `(P3.4) Evaluate Return Compliance -> D9 Orders : Returned-Quantity, Return-Status, and Delivered-State Data`
  - `(P3.2) Complete Delivery -> D11 Deliveries : Delivered-Timestamp Data`

  - `[E2] Rider / Staff -> (P3.3) Fail Delivery : Failure Reason Data`
  - `(P3.3) Fail Delivery -> D11 Deliveries : Failed-Timestamp and Failure Metadata`
  - `(P3.3) Fail Delivery -> D9 Orders : Failed-Order-Status Data`

---

## Level 2 of Process 4: Admin Operations and Monitoring

  ### Subprocesses

  - `(P4.1) Manage Riders and Customers`
  - `(P4.2) Manage Products`
  - `(P4.3) Manage Service Areas`
  - `(P4.4) Manage Settings`
  - `(P4.5) Monitor Orders and Dashboard`

  ### Critical Flows

  - `[E3] Admin -> (P4.1) Manage Riders and Customers : Account-Status Data, Availability Data, Rider-Creation Data`
  - `(P4.1) Manage Riders and Customers -> D1 Users : Updated Account Data`
  - `(P4.1) Manage Riders and Customers -> D2 Staff Profiles : Updated Availability Data`

  - `[E3] Admin -> (P4.2) Manage Products : Product Master Data and Image Data`
  - `(P4.2) Manage Products -> D7 Products : Product Record Data`
  - `(P4.2) Manage Products -> [E5] Cloudinary : Product Image Payload`
  - `[E5] Cloudinary -> (P4.2) Manage Products : Hosted Image URL`

  - `[E3] Admin -> (P4.3) Manage Service Areas : Service-Area Maintenance Data`
  - `(P4.3) Manage Service Areas -> D4 Service Areas : Service-Area Record Data`

  - `[E3] Admin -> (P4.4) Manage Settings : Delivery-Fee, Operating-Hours, Contact, and Timeout Data`
  - `(P4.4) Manage Settings -> D5 Settings : Setting Value Data`

  - `[E3] Admin -> (P4.5) Monitor Orders and Dashboard : Dashboard Query Data, Order-Filter Data, History-View Data`
  - `(P4.5) Monitor Orders and Dashboard -> D9 Orders : Order Monitoring Data`
  - `(P4.5) Monitor Orders and Dashboard -> D11 Deliveries : Delivery Monitoring Data`
  - `(P4.5) Monitor Orders and Dashboard -> D7 Products : Low-Stock Data`
  - `(P4.5) Monitor Orders and Dashboard -> D1 Users : User Count and Status Data`
  - `[E3] Admin -> (P4.5) Monitor Orders and Dashboard : Rider Assignment Data`
  - `(P4.5) Monitor Orders and Dashboard -> D11 Deliveries : Rider Assignment Record Data`
  - `(P4.5) Monitor Orders and Dashboard -> D9 Orders : Assigned-Order-State Data`

  ---

## Level 2 of Process 5: Reporting, Logs, and Data Export

  ### Subprocesses

  - `(P5.1) Generate Order Report`
  - `(P5.2) Generate Delivery Report`
  - `(P5.3) Generate Sales Report`
  - `(P5.4) Read Activity Logs`
  - `(P5.5) Export Database Snapshot`

  ### Critical Flows

  - `[E3] Admin -> (P5.1) Generate Order Report : Report-Filter Data`
  - `(P5.1) Generate Order Report -> D9 Orders : Filtered Order Data`
  - `(P5.1) Generate Order Report -> [E3] Admin : Order Report`

  - `[E3] Admin -> (P5.4) Read Activity Logs : Log-Filter Data`
  - `(P5.4) Read Activity Logs -> D15 Activity Logs : Activity-Log Data`
  - `(P5.4) Read Activity Logs -> [E3] Admin : Log List`

  - `[E3] Admin -> (P5.5) Export Database Snapshot : Export-Format Data`
  - `(P5.5) Export Database Snapshot -> D1 Users : User Export Data`
  - `(P5.5) Export Database Snapshot -> D4 Service Areas : Service-Area Export Data`
  - `(P5.5) Export Database Snapshot -> D5 Settings : Settings Export Data`
  - `(P5.5) Export Database Snapshot -> D6 Customer Addresses : Address Export Data`
  - `(P5.5) Export Database Snapshot -> D7 Products : Product Export Data`
  - `(P5.5) Export Database Snapshot -> D8 Cart Items : Cart Export Data`
  - `(P5.5) Export Database Snapshot -> D9 Orders : Order Export Data`
  - `(P5.5) Export Database Snapshot -> D10 Order Items : Order-Item Export Data`
  - `(P5.5) Export Database Snapshot -> D11 Deliveries : Delivery Export Data`
  - `(P5.5) Export Database Snapshot -> D12 Transactions : Transaction Export Data`
  - `(P5.5) Export Database Snapshot -> D13 Reward Ledger : Reward Export Data`
  - `(P5.5) Export Database Snapshot -> D14 Cancellation Requests : Cancellation Export Data`
  - `(P5.5) Export Database Snapshot -> D15 Activity Logs : Activity-Log Export Data`
  - `(P5.5) Export Database Snapshot -> [E3] Admin : SQL / JSON / CSV Export`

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
