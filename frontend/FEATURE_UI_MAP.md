# Feature to UI Map

This map reflects the real locked backend surface. Requested actions without a backend endpoint are surfaced in the UI as explicit warnings rather than invented behavior.

| Feature | Page | UI Element | API Endpoint |
| --- | --- | --- | --- |
| Login | `frontend/pages/auth/login.html` | Email/password form submit | `POST /auth/login` |
| Logout | Protected pages | Logout button | `POST /auth/logout` |
| View products | `frontend/pages/customer/products.html` | Product grid | `GET /products` |
| Add to cart | `frontend/pages/customer/products.html` | `Add to Cart` button | `POST /cart` |
| Buy now | `frontend/pages/customer/products.html` | `Buy Now` button | `POST /orders/buy-now` |
| View cart | `frontend/pages/customer/cart.html` | Cart item list | `GET /cart` |
| Update cart quantity / return option | `frontend/pages/customer/cart.html` | `Update` button | `PUT /cart` |
| Remove cart item | `frontend/pages/customer/cart.html` | `Remove` button | `DELETE /cart` |
| Checkout cart | `frontend/pages/customer/cart.html`, `frontend/pages/customer/checkout.html` | `Place Order` / `Submit Checkout` | `POST /orders/checkout` |
| Load addresses for checkout | `frontend/pages/customer/checkout.html` | Address dropdown | `GET /addresses` |
| Add address inline | `frontend/pages/customer/checkout.html` | Inline address form | `POST /addresses` |
| View orders | `frontend/pages/customer/orders.html` | Orders list | `GET /orders` |
| View order details | `frontend/pages/customer/orders.html` | `View Details` button / detail panel | `GET /orders/{id}` |
| Cancel order | `frontend/pages/customer/orders.html` | `Cancel` button | `POST /orders/{id}/cancel` |
| Reorder delivered order | `frontend/pages/customer/orders.html` | `Reorder` button | `POST /orders/{id}/reorder` |
| View reward progress | `frontend/pages/customer/rewards.html` | Progress card | `GET /customer/rewards/progress` |
| View reward history | `frontend/pages/customer/rewards.html` | History list | `GET /customer/rewards/history` |
| View profile | `frontend/pages/customer/profile.html` | Account info card | `GET /profile` |
| Edit profile | `frontend/pages/customer/profile.html` | Profile form | `PUT /profile` |
| Change password | `frontend/pages/customer/profile.html` | Password form | `PUT /profile/password` |
| List addresses | `frontend/pages/customer/addresses.html` | Address cards | `GET /addresses` |
| Add address | `frontend/pages/customer/addresses.html` | Address form | `POST /addresses` |
| Edit address | `frontend/pages/customer/addresses.html` | `Edit` button + address form | `PUT /addresses/{id}` |
| Delete address | `frontend/pages/customer/addresses.html` | `Delete` button | `DELETE /addresses/{id}` |
| Set default address | `frontend/pages/customer/addresses.html` | `Set Default` button | `PATCH /addresses/{id}/default` |
| View assigned deliveries | `frontend/pages/staff/dashboard.html` | Assigned queue | `GET /staff/deliveries` |
| Start delivery | `frontend/pages/staff/dashboard.html` | `Start` button | `POST /staff/start` |
| Complete delivery | `frontend/pages/staff/dashboard.html` | `Complete` button | `POST /staff/complete` |
| View availability | `frontend/pages/staff/dashboard.html` | Availability panel | `GET /staff/availability` |
| Toggle availability | `frontend/pages/staff/dashboard.html` | `Toggle Availability` button | `PATCH /staff/availability` |
| View admin users | `frontend/pages/admin/dashboard.html` | Users table | `GET /admin/users` |
| Update user status | `frontend/pages/admin/dashboard.html` | User status button | `PATCH /admin/users` |
| View admin staff | `frontend/pages/admin/dashboard.html` | Staff table | `GET /admin/staff` |
| Update staff availability | `frontend/pages/admin/dashboard.html` | Staff availability button | `PATCH /admin/staff` |
| View admin deliveries | `frontend/pages/admin/dashboard.html` | Deliveries table | `GET /admin/deliveries` |
| View empty tank monitoring | `frontend/pages/admin/dashboard.html`, `frontend/pages/admin/reports.html` | Monitoring panel | `GET /admin/empty-tanks` |
| View missing tanks | `frontend/pages/admin/dashboard.html` | Monitoring panel | `GET /admin/tanks/missing` |
| View admin orders | `frontend/pages/admin/orders.html` | Orders list | `GET /admin/orders` |
| Assign order | `frontend/pages/admin/orders.html` | Staff dropdown + `Assign Order` button | `POST /admin/assign-order` |
| View products for admin | `frontend/pages/admin/products.html` | Products list | `GET /admin/products` |
| Create product | `frontend/pages/admin/products.html` | Product form | `POST /admin/products` |
| Update product stock | `frontend/pages/admin/products.html` | `Update Stock` button | `PATCH /admin/products` with `action=stock` |
| Update product status | `frontend/pages/admin/products.html` | `Update Status` button | `PATCH /admin/products` with `action=status` |
| Product edit metadata | `frontend/pages/admin/products.html` | Disabled warning note | No backend endpoint |
| Product delete | `frontend/pages/admin/products.html` | Disabled warning note | No backend endpoint |
| Product image upload | `frontend/pages/admin/products.html` | Disabled file input | No backend endpoint |
| View activity logs | `frontend/pages/admin/logs.html` | Logs table | `GET /admin/activity-logs` |
| View summary report | `frontend/pages/admin/reports.html` | Summary panel | `GET /admin/reports` |
| View orders report | `frontend/pages/admin/reports.html` | Orders report table | `GET /admin/reports/orders` |
| View deliveries report | `frontend/pages/admin/reports.html` | Deliveries report table | `GET /admin/reports/deliveries` |
| View sales report | `frontend/pages/admin/reports.html` | Sales report table | `GET /admin/reports/sales` |
