# Visual DFD Reference

This file provides a **visual-text / ASCII-style DFD reference** based on the implemented LPG ordering system.

It is not formal diagram software output.  
It is meant to help you:

- sketch the DFD faster on paper
- recreate it in Canva, Draw.io, Visio, or Word
- explain the Yourdon/DeMarco flow during defense

---

## Context Diagram

```text
                +------------------+
                |   [E4] Email     |
                |     Service      |
                +---------^--------+
                          |
                          | OTP email / send result
                          |
+-------------+           |           +----------------------+
| [E1]        |-----------+---------->|                      |
| Customer    |  auth, cart,         | (P0) LPG Ordering    |
|             |  checkout, orders    | and Delivery System  |
|             |<---------------------|                      |
+-------------+  auth result,        +-----------+----------+
                   products, orders               |
                                                  |
                                                  | product image upload /
                                                  | hosted image URL
                                                  v
                                         +------------------+
                                         | [E5] Cloudinary  |
                                         +------------------+

+-------------+                                     +-------------+
| [E2]        |------------------------------------>|             |
| Rider/Staff | delivery actions, availability      |             |
|             |<------------------------------------|             |
+-------------+ assigned queue, history             |             |
                                                     (P0)
+-------------+                                     |             |
| [E3]        |------------------------------------>|             |
| Admin       | manage users, products, orders,     |             |
|             | settings, reports, logs             |             |
|             |<------------------------------------|             |
+-------------+ dashboard, exports, action results  +-------------+
```

---

## Level 0 DFD

```text
 [E1] Customer
 [E2] Rider / Staff
 [E3] Admin
 [E4] Email Service
 [E5] Cloudinary

                         +------------------------------+
                         | (P1) Authentication and OTP  |
                         +------------------------------+
                           |        |         |
                           |        |         +------> D3 Email OTPs
                           |        +----------------> D1 Users
                           +-------------------------> D2 Staff Profiles
                           |
                           +<-----------------------> [E4] Email Service

 [E1] Customer ----------> +------------------------------+
                           | (P2) Customer Ordering and   |
                           |      Checkout                |
                           +------------------------------+
                             |     |     |     |     |
                             |     |     |     |     +----> D14 Cancellation Requests
                             |     |     |     +----------> D13 Reward Ledger
                             |     |     +----------------> D12 Transactions
                             |     +----------------------> D9 Orders
                             +----------------------------> D8 Cart Items
                               \--> D7 Products
                               \--> D6 Customer Addresses
                               \--> D5 Settings
                               \--> D4 Service Areas

 [E2] Rider / Staff -------> +------------------------------+
 [E3] Admin ---------------> | (P3) Delivery Execution and  |
                             |      Return Validation       |
                             +------------------------------+
                               |      |      |      |
                               |      |      |      +------> D12 Transactions
                               |      |      +------------> D11 Deliveries
                               |      +-------------------> D10 Order Items
                               +--------------------------> D9 Orders
                                      \-------------------> D2 Staff Profiles

 [E3] Admin ----------------> +------------------------------+
                              | (P4) Admin Operations and    |
                              |      Monitoring              |
                              +------------------------------+
                                |      |      |      |      |
                                |      |      |      |      +--> D15 Activity Logs
                                |      |      |      +---------> D11 Deliveries
                                |      |      +---------------> D7 Products
                                |      +----------------------> D5 Settings
                                +-----------------------------> D1 Users
                                  \---------------------------> D2 Staff Profiles
                                  \---------------------------> D4 Service Areas
                                  \---------------------------> D9 Orders
                                  \---------------------------> [E5] Cloudinary

 [E3] Admin ----------------> +------------------------------+
                              | (P5) Reporting, Logs, and    |
                              |      Data Export             |
                              +------------------------------+
                                |      |      |      |      |
                                |      |      |      |      +--> D15 Activity Logs
                                |      |      |      +---------> D12 Transactions
                                |      |      +---------------> D11 Deliveries
                                |      +----------------------> D9 Orders
                                +-----------------------------> D1 Users
                                  \---------------------------> D7 Products
```

---

## Level 1 Visual - Authentication and OTP

```text
[Customer/Admin] --> (P1.2 Request OTP) --> D3 Email OTPs --> [Email Service]
[Customer/Admin] <-- (P1.2 Request OTP) <-- generic OTP response

[Customer] --> (P1.3 Register With OTP) --> D3 Email OTPs
(P1.3 Register With OTP) --> D1 Users
(P1.3 Register With OTP) --> D2 Staff Profiles   [staff only]

[Customer] --> (P1.4 Request Reset OTP) --> D3 Email OTPs --> [Email Service]
[Customer] --> (P1.5 Reset Password) --> D3 Email OTPs --> D1 Users
```

---

## Level 1 Visual - Customer Checkout

```text
[Customer] --> (P2.1 Browse Products) --> D7 Products
[Customer] --> (P2.2 Manage Cart) --> D7 Products --> D8 Cart Items
[Customer] --> (P2.3 Manage Addresses) --> D6 Customer Addresses --> D4 Service Areas

[Customer] --> (P2.4 Validate Checkout)
(P2.4 Validate Checkout) --> D5 Settings
(P2.4 Validate Checkout) --> D4 Service Areas
(P2.4 Validate Checkout) --> D7 Products

(P2.4 Validate Checkout) --> (P2.5 Create Order Snapshot)
(P2.5 Create Order Snapshot) --> D9 Orders
(P2.5 Create Order Snapshot) --> D10 Order Items
(P2.5 Create Order Snapshot) --> D12 Transactions
(P2.5 Create Order Snapshot) --> D8 Cart Items

(P2.6 Process Rewards) <--> D13 Reward Ledger
```

---

## Level 1 Visual - Delivery

```text
[Admin] --> (P3.1 Assign Delivery) --> D11 Deliveries --> D9 Orders
[Rider] --> (P3.2 Start Delivery) --> D11 Deliveries
[Rider] --> (P3.3 Complete Delivery) --> D11 Deliveries
[Rider] --> (P3.5 Evaluate Return Compliance) --> D10 Order Items --> D9 Orders
[Rider] --> (P3.4 Fail Delivery) --> D11 Deliveries --> D9 Orders
[Rider] --> availability update --> D2 Staff Profiles
```

---

## Level 1 Visual - Admin Operations

```text
[Admin] --> (P4.1 Manage Users) --> D1 Users --> D2 Staff Profiles
[Admin] --> (P4.2 Manage Products) --> D7 Products --> [Cloudinary]
[Admin] --> (P4.3 Manage Service Areas) --> D4 Service Areas
[Admin] --> (P4.4 Manage Settings) --> D5 Settings
[Admin] --> (P4.5 Monitor Orders) --> D9 Orders --> D11 Deliveries --> D15 Activity Logs
```

---

## Level 1 Visual - Reporting and Export

```text
[Admin] --> (P5.1 Order Report) --> D9 Orders
[Admin] --> (P5.2 Delivery Report) --> D11 Deliveries
[Admin] --> (P5.3 Sales Report) --> D12 Transactions
[Admin] --> (P5.4 Activity Logs) --> D15 Activity Logs
[Admin] --> (P5.5 Database Export) --> all major data stores --> SQL / JSON / CSV
```

---

## Fast Drawing Guide

If you need to redraw this quickly:

1. Draw 5 external entities:
   - Customer
   - Rider / Staff
   - Admin
   - Email Service
   - Cloudinary

2. Draw 5 main processes:
   - Authentication and OTP
   - Customer Ordering and Checkout
   - Delivery Execution and Return Validation
   - Admin Operations and Monitoring
   - Reporting, Logs, and Export

3. Draw 15 data stores:
   - Users
   - Staff Profiles
   - Email OTPs
   - Service Areas
   - Settings
   - Customer Addresses
   - Products
   - Cart Items
   - Orders
   - Order Items
   - Deliveries
   - Transactions
   - Reward Ledger
   - Cancellation Requests
   - Activity Logs

4. Connect each process only to the stores it actually uses.

5. Label flows by meaning, not just by object name:
   - login data
   - OTP request
   - order snapshot
   - delivery action
   - export request

---

## Defense Use

Short explanation:

> The DFD shows that the system is divided into five core processes: authentication, customer checkout, rider delivery execution, admin operations, and reporting/export. Each process interacts only with the data stores needed for that function, while external services such as email and Cloudinary remain outside the system boundary.
