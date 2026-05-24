# Data Flow Diagrams

This file documents the Data Flow Diagrams (DFD) for the AJ Trading LPG Ordering System from Level 0 (Context Diagram) through Level 2 (Sub-Process Decomposition).

## DFD Notation

| Symbol | Meaning |
|--------|---------|
| Rectangle | External Entity |
| Rounded / Circle | Process |
| Open-ended rectangle | Data Store |
| Arrow | Data Flow |

## External Entities

| ID | Entity | Description |
|----|--------|-------------|
| E1 | Customer | Registered customer who browses products, places orders, and tracks deliveries |
| E2 | Rider / Staff | Delivery personnel who manage assigned deliveries and cylinder returns |
| E3 | Admin | System administrator who manages products, users, settings, and monitors operations |

## Data Stores

| ID | Store | Database Table |
|----|-------|----------------|
| D1 | Users | `users` |
| D2 | Staff Profiles | `staff_profiles` |
| D3 | Products | `products` |
| D4 | Cart Items | `cart_items` |
| D5 | Orders | `orders` |
| D6 | Order Items | `order_items` |
| D7 | Deliveries | `deliveries` |
| D8 | Customer Addresses | `customer_addresses` |
| D9 | Service Areas | `service_areas` |
| D10 | Settings | `settings` |
| D11 | Transactions | `transactions` |
| D12 | Activity Logs | `activity_logs` |
| D13 | Reward Ledger | `reward_ledger` |
| D14 | Cancellation Requests | `cancellation_requests` |
| D15 | Email OTPs | `email_otps` |
| D16 | Inventory Movements | `inventory_movements` |

---

## Level 0 — Context Diagram

The context diagram shows the system as a single process and all external entity interactions.

```mermaid
flowchart TB
    E1["👤 Customer (E1)"]
    E2["🚚 Rider / Staff (E2)"]
    E3["🔧 Admin (E3)"]
    P0(("0\nAJ Trading\nLPG Ordering\nSystem"))

    E1 -- "Registration & Login Credentials" --> P0
    E1 -- "Product Browsing Requests" --> P0
    E1 -- "Cart Actions (Add / Update / Remove)" --> P0
    E1 -- "Checkout & Order Details" --> P0
    E1 -- "Address Management Requests" --> P0
    E1 -- "Cancellation & Reorder Requests" --> P0
    E1 -- "Profile Updates" --> P0
    P0 -- "Auth Tokens & Session Data" --> E1
    P0 -- "Product Listings & Details" --> E1
    P0 -- "Cart State & Totals" --> E1
    P0 -- "Order Confirmation & Status" --> E1
    P0 -- "Reward Progress & History" --> E1
    P0 -- "Saved Addresses" --> E1

    E2 -- "Login Credentials" --> P0
    E2 -- "Availability Toggle" --> P0
    E2 -- "Delivery Status Updates" --> P0
    E2 -- "Empty Cylinder Return Data" --> P0
    P0 -- "Assigned Delivery Queue" --> E2
    P0 -- "Delivery Details & Order Info" --> E2
    P0 -- "Delivery History" --> E2

    E3 -- "Login Credentials" --> P0
    E3 -- "Product Data (Add / Edit / Stock)" --> P0
    E3 -- "User Management Actions" --> P0
    E3 -- "Rider Assignment" --> P0
    E3 -- "Settings Updates" --> P0
    E3 -- "Service Area Data" --> P0
    P0 -- "Dashboard & Operational Summaries" --> E3
    P0 -- "Order & Delivery Reports" --> E3
    P0 -- "Activity Logs" --> E3
    P0 -- "Database Exports" --> E3
```

---

## Level 1 — Major Process Decomposition

The system is decomposed into eight major processes.

| Process | Name | Description |
|---------|------|-------------|
| 1.0 | User Authentication | Registration, login, logout, OTP verification, password reset |
| 2.0 | Product Management | Product browsing (customer), product CRUD and stock management (admin) |
| 3.0 | Cart Management | Add, update, remove cart items with stock validation |
| 4.0 | Order Processing | Checkout, buy-now, cancellation, and reorder workflows |
| 5.0 | Delivery Management | Rider assignment, delivery execution, empty cylinder reconciliation |
| 6.0 | Payment & Transaction Management | Transaction creation, payment confirmation, additional charge handling |
| 7.0 | Reward Management | Reward earning, progress tracking, redemption at checkout |
| 8.0 | System Administration | Settings, service areas, user management, logs, reports, database exports |

```mermaid
flowchart TB
    E1["👤 Customer"]
    E2["🚚 Rider / Staff"]
    E3["🔧 Admin"]

    P1(("1.0\nUser\nAuthentication"))
    P2(("2.0\nProduct\nManagement"))
    P3(("3.0\nCart\nManagement"))
    P4(("4.0\nOrder\nProcessing"))
    P5(("5.0\nDelivery\nManagement"))
    P6(("6.0\nPayment &\nTransaction\nManagement"))
    P7(("7.0\nReward\nManagement"))
    P8(("8.0\nSystem\nAdministration"))

    D1[("D1: Users")]
    D2[("D2: Staff Profiles")]
    D3[("D3: Products")]
    D4[("D4: Cart Items")]
    D5[("D5: Orders")]
    D6[("D6: Order Items")]
    D7[("D7: Deliveries")]
    D8[("D8: Customer Addresses")]
    D9[("D9: Service Areas")]
    D10[("D10: Settings")]
    D11[("D11: Transactions")]
    D12[("D12: Activity Logs")]
    D13[("D13: Reward Ledger")]
    D14[("D14: Cancellation Requests")]
    D15[("D15: Email OTPs")]
    D16[("D16: Inventory Movements")]

    %% Authentication
    E1 -- "Registration / Login / OTP / Reset" --> P1
    E2 -- "Login Credentials" --> P1
    E3 -- "Login Credentials" --> P1
    P1 -- "Auth Token & User Info" --> E1
    P1 -- "Auth Token & User Info" --> E2
    P1 -- "Auth Token & User Info" --> E3
    P1 <--> D1
    P1 <--> D15

    %% Product Management
    E1 -- "Browse / Search / Filter" --> P2
    E3 -- "Add / Edit / Stock Update / Upload Image" --> P2
    P2 -- "Product Listings" --> E1
    P2 -- "Product List & Status" --> E3
    P2 <--> D3
    P2 <--> D16

    %% Cart Management
    E1 -- "Add / Update / Remove Items" --> P3
    P3 -- "Cart State & Totals" --> E1
    P3 <--> D4
    P3 --> D3

    %% Order Processing
    E1 -- "Checkout / Buy-Now / Cancel / Reorder" --> P4
    P4 -- "Order Confirmation & Status" --> E1
    P4 <--> D5
    P4 <--> D6
    P4 --> D4
    P4 --> D3
    P4 <--> D8
    P4 --> D9
    P4 --> D10
    P4 <--> D14
    P4 <--> D16

    %% Delivery Management
    E3 -- "Assign Rider" --> P5
    E2 -- "Start / Complete / Fail Delivery" --> P5
    E2 -- "Empty Cylinder Return Data" --> P5
    P5 -- "Delivery Queue & History" --> E2
    P5 -- "Delivery Status" --> E3
    P5 <--> D7
    P5 <--> D5
    P5 <--> D2
    P5 <--> D16

    %% Payment & Transaction
    P6 <--> D11
    P6 --> D5
    P6 --> D7
    P6 --> D12
    E3 -- "Confirm Payment" --> P6
    P6 -- "Transaction Status" --> E3

    %% Rewards
    P7 <--> D13
    P7 --> D3
    P7 --> D5
    E1 -- "View Progress / Redeem" --> P7
    P7 -- "Reward Progress & History" --> E1

    %% System Administration
    E3 -- "Settings / Service Areas / User Mgmt" --> P8
    P8 -- "Dashboard / Logs / Reports / Exports" --> E3
    P8 <--> D10
    P8 <--> D9
    P8 <--> D1
    P8 <--> D2
    P8 <--> D12
```

---

## Level 2 — Sub-Process Decomposition

### Process 1.0 — User Authentication

| Process | Name |
|---------|------|
| 1.1 | Register Customer Account |
| 1.2 | Verify OTP |
| 1.3 | Login |
| 1.4 | Logout |
| 1.5 | Request Password Reset OTP |
| 1.6 | Reset Password |

```mermaid
flowchart TB
    E1["👤 Customer"]
    E2["🚚 Rider / Staff"]
    E3["🔧 Admin"]

    P1_1(("1.1\nRegister\nCustomer"))
    P1_2(("1.2\nVerify\nOTP"))
    P1_3(("1.3\nLogin"))
    P1_4(("1.4\nLogout"))
    P1_5(("1.5\nRequest\nReset OTP"))
    P1_6(("1.6\nReset\nPassword"))

    D1[("D1: Users")]
    D15[("D15: Email OTPs")]
    D12[("D12: Activity Logs")]

    E1 -- "Name, Email, Password, Contact, OTP" --> P1_1
    P1_1 -- "Account Created Confirmation" --> E1
    P1_1 --> D1
    P1_1 --> D12

    E1 -- "Email + OTP Code" --> P1_2
    P1_2 -- "Verification Result" --> E1
    P1_2 <--> D15

    E1 -- "Email + Password" --> P1_3
    E2 -- "Email + Password" --> P1_3
    E3 -- "Email + Password" --> P1_3
    P1_3 -- "JWT Token + User Data" --> E1
    P1_3 -- "JWT Token + User Data" --> E2
    P1_3 -- "JWT Token + User Data" --> E3
    P1_3 --> D1
    P1_3 --> D12

    E1 -- "Logout Request" --> P1_4
    E2 -- "Logout Request" --> P1_4
    E3 -- "Logout Request" --> P1_4
    P1_4 -- "Session Invalidated" --> E1
    P1_4 -- "Session Invalidated" --> E2
    P1_4 -- "Session Invalidated" --> E3
    P1_4 --> D1

    E1 -- "Email Address" --> P1_5
    P1_5 -- "OTP Sent Confirmation" --> E1
    P1_5 --> D15
    P1_5 --> D1

    E1 -- "Email + OTP + New Password" --> P1_6
    P1_6 -- "Password Reset Confirmation" --> E1
    P1_6 --> D1
    P1_6 --> D15
    P1_6 --> D12
```

---

### Process 2.0 — Product Management

| Process | Name |
|---------|------|
| 2.1 | Browse Products (Customer) |
| 2.2 | View Product Details |
| 2.3 | Add Product (Admin) |
| 2.4 | Edit Product (Admin) |
| 2.5 | Update Stock (Admin) |
| 2.6 | Upload Product Image (Admin) |
| 2.7 | Update Product Status (Admin) |

```mermaid
flowchart TB
    E1["👤 Customer"]
    E3["🔧 Admin"]

    P2_1(("2.1\nBrowse\nProducts"))
    P2_2(("2.2\nView Product\nDetails"))
    P2_3(("2.3\nAdd\nProduct"))
    P2_4(("2.4\nEdit\nProduct"))
    P2_5(("2.5\nUpdate\nStock"))
    P2_6(("2.6\nUpload\nImage"))
    P2_7(("2.7\nUpdate\nStatus"))

    D3[("D3: Products")]
    D12[("D12: Activity Logs")]
    D16[("D16: Inventory Movements")]

    E1 -- "Search / Filter Criteria" --> P2_1
    P2_1 -- "Filtered Product List" --> E1
    P2_1 --> D3

    E1 -- "Product ID" --> P2_2
    P2_2 -- "Product Details + Pricing" --> E1
    P2_2 --> D3

    E3 -- "Product Data" --> P2_3
    P2_3 -- "Created Product" --> E3
    P2_3 --> D3
    P2_3 --> D12

    E3 -- "Updated Product Fields" --> P2_4
    P2_4 -- "Updated Product" --> E3
    P2_4 --> D3
    P2_4 --> D12

    E3 -- "Stock Quantity + Reason" --> P2_5
    P2_5 -- "Updated Stock" --> E3
    P2_5 --> D3
    P2_5 --> D16
    P2_5 --> D12

    E3 -- "Image File" --> P2_6
    P2_6 -- "Image URL" --> E3
    P2_6 --> D3

    E3 -- "Status Change" --> P2_7
    P2_7 -- "Updated Status" --> E3
    P2_7 --> D3
    P2_7 --> D12
```

---

### Process 3.0 — Cart Management

| Process | Name |
|---------|------|
| 3.1 | Add Item to Cart |
| 3.2 | Update Cart Item |
| 3.3 | Remove Cart Item |
| 3.4 | View Cart |

```mermaid
flowchart TB
    E1["👤 Customer"]

    P3_1(("3.1\nAdd Item\nto Cart"))
    P3_2(("3.2\nUpdate\nCart Item"))
    P3_3(("3.3\nRemove\nCart Item"))
    P3_4(("3.4\nView\nCart"))

    D3[("D3: Products")]
    D4[("D4: Cart Items")]

    E1 -- "Product ID, Quantity, Purchase Type" --> P3_1
    P3_1 -- "Updated Cart State" --> E1
    P3_1 --> D3
    P3_1 --> D4

    E1 -- "Product ID, New Quantity / Type" --> P3_2
    P3_2 -- "Updated Cart State" --> E1
    P3_2 --> D3
    P3_2 <--> D4

    E1 -- "Product ID" --> P3_3
    P3_3 -- "Removal Confirmation" --> E1
    P3_3 --> D4

    E1 -- "Cart Request" --> P3_4
    P3_4 -- "Cart Items + Totals" --> E1
    P3_4 --> D4
    P3_4 --> D3
```

---

### Process 4.0 — Order Processing

| Process | Name |
|---------|------|
| 4.1 | Checkout (Cart-Based) |
| 4.2 | Buy Now (Direct Single-Item) |
| 4.3 | View Orders |
| 4.4 | Cancel Order |
| 4.5 | Reorder Previous Order |

```mermaid
flowchart TB
    E1["👤 Customer"]

    P4_1(("4.1\nCheckout"))
    P4_2(("4.2\nBuy Now"))
    P4_3(("4.3\nView\nOrders"))
    P4_4(("4.4\nCancel\nOrder"))
    P4_5(("4.5\nReorder"))

    D3[("D3: Products")]
    D4[("D4: Cart Items")]
    D5[("D5: Orders")]
    D6[("D6: Order Items")]
    D8[("D8: Customer Addresses")]
    D9[("D9: Service Areas")]
    D10[("D10: Settings")]
    D11[("D11: Transactions")]
    D12[("D12: Activity Logs")]
    D14[("D14: Cancellation Requests")]
    D16[("D16: Inventory Movements")]

    E1 -- "Selected Items, Address, Schedule" --> P4_1
    P4_1 -- "Order Confirmation + Total" --> E1
    P4_1 --> D4
    P4_1 --> D3
    P4_1 --> D8
    P4_1 --> D9
    P4_1 --> D10
    P4_1 --> D5
    P4_1 --> D6
    P4_1 --> D11
    P4_1 --> D16
    P4_1 --> D12

    E1 -- "Product, Quantity, Type, Address, Schedule" --> P4_2
    P4_2 -- "Order Confirmation + Total" --> E1
    P4_2 --> D3
    P4_2 --> D8
    P4_2 --> D9
    P4_2 --> D10
    P4_2 --> D5
    P4_2 --> D6
    P4_2 --> D11
    P4_2 --> D16
    P4_2 --> D12

    E1 -- "Filter / Pagination Params" --> P4_3
    P4_3 -- "Order List + Details" --> E1
    P4_3 --> D5
    P4_3 --> D6

    E1 -- "Order ID + Reason" --> P4_4
    P4_4 -- "Cancellation Status" --> E1
    P4_4 <--> D5
    P4_4 --> D3
    P4_4 --> D14
    P4_4 --> D16
    P4_4 --> D12

    E1 -- "Original Order ID + New Schedule" --> P4_5
    P4_5 -- "New Order Confirmation" --> E1
    P4_5 --> D5
    P4_5 --> D6
    P4_5 --> D3
    P4_5 --> D8
    P4_5 --> D9
    P4_5 --> D11
    P4_5 --> D16
    P4_5 --> D12
```

---

### Process 5.0 — Delivery Management

| Process | Name |
|---------|------|
| 5.1 | Assign Rider to Order |
| 5.2 | Start Delivery |
| 5.3 | Complete Delivery |
| 5.4 | Fail Delivery |
| 5.5 | Reconcile Empty Cylinders |
| 5.6 | Toggle Rider Availability |
| 5.7 | View Delivery Queue and History |

```mermaid
flowchart TB
    E2["🚚 Rider / Staff"]
    E3["🔧 Admin"]

    P5_1(("5.1\nAssign\nRider"))
    P5_2(("5.2\nStart\nDelivery"))
    P5_3(("5.3\nComplete\nDelivery"))
    P5_4(("5.4\nFail\nDelivery"))
    P5_5(("5.5\nReconcile\nEmpty Cylinders"))
    P5_6(("5.6\nToggle\nAvailability"))
    P5_7(("5.7\nView Queue\n& History"))

    D2[("D2: Staff Profiles")]
    D5[("D5: Orders")]
    D7[("D7: Deliveries")]
    D11[("D11: Transactions")]
    D12[("D12: Activity Logs")]
    D16[("D16: Inventory Movements")]

    E3 -- "Order ID + Rider ID" --> P5_1
    P5_1 -- "Assignment Confirmation" --> E3
    P5_1 --> D7
    P5_1 <--> D5
    P5_1 --> D2
    P5_1 --> D11
    P5_1 --> D12

    E2 -- "Delivery ID" --> P5_2
    P5_2 -- "Delivery Started" --> E2
    P5_2 <--> D7
    P5_2 <--> D5
    P5_2 --> D12

    E2 -- "Delivery ID + Return Data" --> P5_3
    P5_3 -- "Delivery Completed" --> E2
    P5_3 <--> D7
    P5_3 <--> D5
    P5_3 --> D16
    P5_3 --> D12

    E2 -- "Delivery ID + Failure Reason" --> P5_4
    P5_4 -- "Failure Recorded" --> E2
    P5_4 <--> D7
    P5_4 <--> D5
    P5_4 --> D12

    E2 -- "Actual Empty Qty" --> P5_5
    P5_5 -- "Reconciliation Result + Charges" --> E2
    P5_5 <--> D7
    P5_5 <--> D11
    P5_5 --> D16
    P5_5 --> D12

    E2 -- "Availability Status" --> P5_6
    P5_6 -- "Updated Availability" --> E2
    P5_6 <--> D2

    E2 -- "Filter / Date Params" --> P5_7
    P5_7 -- "Queue + History Data" --> E2
    P5_7 --> D7
    P5_7 --> D5
```

---

### Process 6.0 — Payment & Transaction Management

| Process | Name |
|---------|------|
| 6.1 | Create Transaction Record |
| 6.2 | Confirm Payment |
| 6.3 | Apply Additional Charges |

```mermaid
flowchart TB
    E3["🔧 Admin"]

    P6_1(("6.1\nCreate\nTransaction"))
    P6_2(("6.2\nConfirm\nPayment"))
    P6_3(("6.3\nApply\nAdditional\nCharges"))

    D5[("D5: Orders")]
    D7[("D7: Deliveries")]
    D11[("D11: Transactions")]
    D12[("D12: Activity Logs")]

    P6_1 --> D11
    P6_1 --> D5

    E3 -- "Transaction ID + Confirmer" --> P6_2
    P6_2 -- "Payment Confirmed" --> E3
    P6_2 <--> D11
    P6_2 --> D5
    P6_2 --> D12

    P6_3 --> D7
    P6_3 <--> D11
    P6_3 --> D12
```

---

### Process 7.0 — Reward Management

| Process | Name |
|---------|------|
| 7.1 | Earn Reward (Post-Delivery) |
| 7.2 | View Reward Progress |
| 7.3 | View Reward History |
| 7.4 | Redeem Reward at Checkout |
| 7.5 | View Reward Catalog |

```mermaid
flowchart TB
    E1["👤 Customer"]

    P7_1(("7.1\nEarn\nReward"))
    P7_2(("7.2\nView\nProgress"))
    P7_3(("7.3\nView\nHistory"))
    P7_4(("7.4\nRedeem at\nCheckout"))
    P7_5(("7.5\nView\nCatalog"))

    D3[("D3: Products")]
    D5[("D5: Orders")]
    D10[("D10: Settings")]
    D13[("D13: Reward Ledger")]

    P7_1 --> D13
    P7_1 --> D5
    P7_1 --> D3
    P7_1 --> D10

    E1 -- "Progress Request" --> P7_2
    P7_2 -- "Reward Summary" --> E1
    P7_2 --> D13
    P7_2 --> D5

    E1 -- "History Request" --> P7_3
    P7_3 -- "Reward Ledger Data" --> E1
    P7_3 --> D13

    E1 -- "Redeem Flag at Checkout" --> P7_4
    P7_4 -- "Reward Items Attached" --> E1
    P7_4 <--> D13
    P7_4 --> D3
    P7_4 --> D10

    E1 -- "Catalog Request" --> P7_5
    P7_5 -- "Available Reward Products" --> E1
    P7_5 --> D3
    P7_5 --> D13
```

---

### Process 8.0 — System Administration

| Process | Name |
|---------|------|
| 8.1 | Manage Settings |
| 8.2 | Manage Service Areas |
| 8.3 | Manage Customer Accounts |
| 8.4 | Manage Staff Accounts |
| 8.5 | View Dashboard |
| 8.6 | View Activity Logs |
| 8.7 | Generate Reports |
| 8.8 | Export Database |

```mermaid
flowchart TB
    E3["🔧 Admin"]

    P8_1(("8.1\nManage\nSettings"))
    P8_2(("8.2\nManage\nService Areas"))
    P8_3(("8.3\nManage\nCustomers"))
    P8_4(("8.4\nManage\nStaff"))
    P8_5(("8.5\nView\nDashboard"))
    P8_6(("8.6\nView\nActivity Logs"))
    P8_7(("8.7\nGenerate\nReports"))
    P8_8(("8.8\nExport\nDatabase"))

    D1[("D1: Users")]
    D2[("D2: Staff Profiles")]
    D3[("D3: Products")]
    D5[("D5: Orders")]
    D7[("D7: Deliveries")]
    D9[("D9: Service Areas")]
    D10[("D10: Settings")]
    D11[("D11: Transactions")]
    D12[("D12: Activity Logs")]

    E3 -- "Delivery Fee, Hours, Contact, Timeout" --> P8_1
    P8_1 -- "Updated Settings" --> E3
    P8_1 <--> D10
    P8_1 --> D12

    E3 -- "Barangay + City + Status" --> P8_2
    P8_2 -- "Service Area List" --> E3
    P8_2 <--> D9
    P8_2 --> D12

    E3 -- "Status / Account Updates" --> P8_3
    P8_3 -- "Customer List" --> E3
    P8_3 <--> D1
    P8_3 --> D12

    E3 -- "Create / Edit / Status Updates" --> P8_4
    P8_4 -- "Staff List" --> E3
    P8_4 <--> D1
    P8_4 <--> D2
    P8_4 --> D12

    E3 -- "Dashboard Request" --> P8_5
    P8_5 -- "Revenue, Orders, Staff, Low-Stock" --> E3
    P8_5 --> D5
    P8_5 --> D7
    P8_5 --> D3
    P8_5 --> D1
    P8_5 --> D2
    P8_5 --> D11

    E3 -- "Filter / Pagination" --> P8_6
    P8_6 -- "Log Entries" --> E3
    P8_6 --> D12

    E3 -- "Report Type + Date Range" --> P8_7
    P8_7 -- "Order / Delivery / Sales Report" --> E3
    P8_7 --> D5
    P8_7 --> D7
    P8_7 --> D11

    E3 -- "Export Format (SQL / JSON / CSV)" --> P8_8
    P8_8 -- "Database Export File" --> E3
    P8_8 --> D1
    P8_8 --> D3
    P8_8 --> D5
```

---

## Process-to-Data Store Matrix

| Process | D1 | D2 | D3 | D4 | D5 | D6 | D7 | D8 | D9 | D10 | D11 | D12 | D13 | D14 | D15 | D16 |
|---------|----|----|----|----|----|----|----|----|----|----|-----|-----|-----|-----|-----|-----|
| 1.0 Auth | RW | | | | | | | | | | | W | | | RW | |
| 2.0 Products | | | RW | | | | | | | | | W | | | | W |
| 3.0 Cart | | | R | RW | | | | | | | | | | | | |
| 4.0 Orders | | | RW | RW | RW | W | | R | R | R | W | W | | W | | W |
| 5.0 Delivery | | RW | | | RW | | RW | | | | RW | W | | | | W |
| 6.0 Payment | | | | | R | | R | | | | RW | W | | | | |
| 7.0 Rewards | | | R | | R | | | | | R | | | RW | | | |
| 8.0 Admin | RW | RW | R | | R | | R | | RW | RW | R | RW | | | | |

Legend: **R** = Read, **W** = Write, **RW** = Read and Write

---

## Key Data Flow Rules

1. **Stock deduction flows through Process 4.0** — stock is reserved atomically at checkout, not at delivery.
2. **Snapshot data flows are one-directional** — orders capture address and price snapshots at checkout; later address edits do not flow back.
3. **Business truth flows from backend to frontend** — totals, stock acceptance, delivery fees, and status are always backend-computed.
4. **Reward attachment flows through checkout** — rewards are earned post-delivery and redeemed at the next checkout.
5. **Empty cylinder reconciliation flows through Process 5.0** — additional charges are computed and flow into transactions.
6. **Settings flow into multiple processes** — delivery fee, operating hours, and reward config are read at checkout, scheduling, and reward distribution.
