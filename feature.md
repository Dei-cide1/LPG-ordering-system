# System Features

This file summarizes the main features of the LPG ordering and delivery system in a form suitable for Chapter 1 documentation.

## System Overview

The system is a role-based LPG ordering platform designed to support customer ordering, rider delivery operations, and admin monitoring/management. It focuses on online ordering of LPG cylinders, controlled checkout, delivery scheduling, order tracking, and operational visibility.

The system has three main user groups:

- Customer
- Rider / Staff
- Admin

## General Features

- Secure role-based login
- Protected access per user role
- Real-time or controlled-refresh operational pages
- Order tracking from placement to delivery
- Delivery scheduling using delivery date and time slot
- Snapshot-based order records for stable delivery and reporting data
- Config-driven system behavior through admin-managed settings
- Activity logging for admin monitoring
- Reporting for orders, deliveries, and sales

## Customer Features

### Account and Access

- Customer login
- Logout with confirmation
- Profile viewing and updating
- Password change

### Product Browsing

- View available LPG cylinder products
- Search products
- Filter products
- View product details
- View exchange price and purchase price

### Cart and Checkout

- Add products to cart
- Update item quantity in cart
- Remove items from cart
- Select specific cart items for checkout
- Buy now for direct single-item checkout
- Choose purchase type:
  - `EXCHANGE`
  - `PURCHASE`
- Select delivery address
- Manage saved addresses
- Choose delivery date and preferred time slot
- View order summary before placing order
- Use cash on delivery payment flow
- View backend-owned delivery fee and computed checkout total

### Orders and Rewards

- View current and past orders
- View detailed order status
- Cancel eligible orders
- Reorder previous eligible orders
- View reward progress
- View reward history
- Redeem available rewards during checkout

## Rider / Staff Features

### Delivery Operations

- View assigned deliveries
- View active deliveries
- Start delivery
- Mark delivery as completed
- Mark delivery as failed
- Submit returned empty-cylinder quantity for exchange orders

### Delivery Monitoring

- View delivery history
- Filter deliveries by time slot
- View cancelled, failed, and completed deliveries
- Refresh delivery queue and active workload

### Availability

- Toggle rider availability
- View current assignment workload

## Admin Features

### Dashboard and Monitoring

- View dashboard summary of daily operations
- Monitor revenue, order activity, staff status, and low-stock items
- View recent orders preview
- Monitor overdue and unassigned overdue deliveries
- View settings-page counters for customers, riders, and products

### Order Management

- View all customer orders
- Search and filter orders
- Assign riders to pending orders
- Monitor delivery schedule by date and time slot
- Track overdue, active, and completed delivery activity

### Product Management

- View product list
- Search and filter products
- Add new products
- Edit product details
- Update stock
- Update product status
- Soft delete products
- Upload product images

### User and Staff Management

- Manage customer accounts
- Manage rider/staff accounts
- Update account status and availability where applicable

### Settings and Service Coverage

- Update delivery fee
- Update opening and closing time
- Update public contact email and phone
- Update session timeout for future logins
- Preview public customer help contact card
- Manage service areas in a separate admin page
- Add, edit, activate, and deactivate service coverage
- Download database exports in:
  - SQL
  - JSON
  - CSV

### Logs and Reports

- View system activity logs
- Filter and paginate logs
- View reports for:
  - orders
  - deliveries
  - sales

## Operational Features

### Delivery Scheduling

- Customers choose a preferred delivery date and time slot
- Time slots guide scheduling priority but do not block delivery execution
- Overdue deliveries remain visible for admin and rider operations
- Service-area validation is enforced at checkout using admin-managed coverage

### Stock Control

- Out-of-stock products are hidden from customer product listing
- Cart validates requested quantity early
- Checkout is the final stock validation point
- Stock is deducted at checkout, not at delivery

### Order and Address Integrity

- Orders store a snapshot of delivery address details
- Historical orders remain valid even if customer addresses are later edited or deleted
- Order totals use backend-controlled delivery fee settings

### Return Handling

- `EXCHANGE` orders require empty-cylinder return validation during delivery
- `PURCHASE` orders do not require cylinder return
- Return result is recorded as part of delivery completion

### Administrative Control

- Settings control runtime behavior instead of hardcoded values
- Service areas remain a separate operational module from settings
- Database export is admin-only and available as SQL, JSON, and structured CSV

## Summary

The system supports the complete workflow of LPG ordering and delivery: customer ordering, checkout, scheduling, rider delivery execution, and admin monitoring. It also enforces key operational rules for stock control, delivery scheduling, address consistency, and cylinder-return handling, making it suitable for real-world LPG distribution operations.
