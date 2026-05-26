# System Presentation Script

This file is a short presentation guide for explaining the LPG Ordering System during defense, demo, or chapter presentation.

---

## 1. Short System Introduction Anthony

You can start with this:

> Our system is an LPG ordering and delivery management system designed to support customer ordering, admin operations, rider delivery execution, and reporting. It digitizes the ordering workflow while still reflecting the actual business operations of LPG distribution.

---

## 2. Problem Statement Script VAL

> In the traditional setup, LPG orders may be handled manually through phone calls, handwritten recording, and verbal rider dispatching. This creates delays, inconsistent records, and weak tracking of delivery status, stock movement, and customer order history.

> Because of that, the system was developed to provide a centralized platform where customers can place orders, admins can manage products and riders, and riders can execute deliveries with clearer operational visibility.

---

## 3. Main System Overview Script

> The system has three main user levels: customer, rider, and admin.

> For customers, the system supports account registration, OTP verification, product browsing, cart management, checkout, order history, reward tracking, and address management.

> For riders, the system supports assigned delivery viewing, delivery execution, delivery completion or failure reporting, and return-quantity submission for exchange orders.

> For admins, the system supports product management, user management, rider assignment, service-area management, settings control, logs, reporting, and database backup or export.

---


---

## 5. Delivery and Return Flow Script ---MENARD

> One important part of the system is the delivery and return validation process. The rider does not manage stock deduction. Stock is already reserved and deducted during checkout, because checkout is the system’s hard transactional boundary.

> During delivery, the rider only executes the delivery workflow and submits the returned empty-cylinder quantity when required. The backend then evaluates whether the return requirement has been satisfied for exchange-type orders.

> This design keeps checkout truth, delivery truth, and return evaluation separated properly.

---

## 6. Authentication and OTP Script -- VAL LOGIN

> The system also uses OTP-based verification for registration and password reset. This means the user account is only created after successful OTP verification, and password reset is also allowed only after verified OTP. This strengthens account security and prevents unverified account creation.


## 8. Unique Features of the System

These are the important features that should be stated clearly during presentation:

### C. OTP-Verified Registration and Reset

> The system prevents account creation without verified email OTP and also applies OTP to password reset. This gives the authentication flow a stronger security boundary compared to ordinary registration forms.

### D. Service-Area Enforcement

> The system does not allow checkout outside configured service areas. This is important for real delivery operations because it prevents invalid orders that cannot actually be served.

### E. Delivery Return Validation for LPG Exchange

> The system distinguishes between purchase and exchange workflows. For exchange orders, the rider submits the returned empty-cylinder quantity and the backend evaluates whether the return requirement is complete or missing.

### F. Role-Based Operational Separation

> Customer, rider, and admin each have separate responsibilities, and the system preserves that separation clearly in both the interface and backend rules.

## 10. Short Closing Script ---MENARD

> In summary, the system improves LPG order handling by digitizing customer ordering, rider delivery tracking, admin control, reporting, and security-sensitive account processes. At the same time, it preserves real operational constraints such as service areas, exchange returns, and manual fallback delivery coordination.



