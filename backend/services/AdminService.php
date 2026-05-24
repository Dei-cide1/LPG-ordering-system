<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/User.php';
require_once __DIR__ . '/../models/Delivery.php';
require_once __DIR__ . '/../models/ActivityLog.php';
require_once __DIR__ . '/../models/Order.php';
require_once __DIR__ . '/DeliveryService.php';
require_once __DIR__ . '/DeliveryScheduleService.php';
require_once __DIR__ . '/LogService.php';
require_once __DIR__ . '/ProductService.php';
require_once __DIR__ . '/ReportService.php';
require_once __DIR__ . '/../models/OrderItem.php';
require_once __DIR__ . '/../models/InventoryMovement.php';

class AdminService
{
    private const DASHBOARD_RECENT_ORDER_LIMIT = 5;

    private DeliveryScheduleService $deliveryScheduleService;
    private DeliveryService $deliveryService;
    private Delivery $deliveryModel;
    private ActivityLog $activityLogModel;
    private LogService $logService;
    private Order $orderModel;
    private ProductService $productService;
    private ReportService $reportService;
    private User $userModel;
    private OrderItem $orderItemModel;
    private InventoryMovement $inventoryMovementModel;

    public function __construct()
    {
        $this->deliveryScheduleService = new DeliveryScheduleService();
        $this->deliveryService = new DeliveryService();
        $this->deliveryModel = new Delivery();
        $this->activityLogModel = new ActivityLog();
        $this->logService = new LogService();
        $this->orderModel = new Order();
        $this->productService = new ProductService();
        $this->reportService = new ReportService();
        $this->userModel = new User();
        $this->orderItemModel = new OrderItem();
        $this->inventoryMovementModel = new InventoryMovement();
    }

    public function listUsers(?string $role = null): array
    {
        if ($role !== null && $role !== '') {
            if (!in_array($role, ['customer', 'staff', 'admin'], true)) {
                throw new RuntimeException('Invalid role filter.');
            }

            return $this->userModel->listByRole($role);
        }

        $all = array_merge(
            $this->userModel->listByRole('admin'),
            $this->userModel->listByRole('staff'),
            $this->userModel->listByRole('customer')
        );

        usort($all, static fn(array $a, array $b): int => (int) $b['id'] <=> (int) $a['id']);

        return $all;
    }

    public function updateUserStatus(int $adminId, int $userId, string $status): array
    {
        if ($userId <= 0) {
            throw new RuntimeException('Invalid user id.');
        }

        if (!in_array($status, ['active', 'inactive'], true)) {
            throw new RuntimeException('Invalid user status. Allowed: active, inactive.');
        }

        $user = $this->userModel->findById($userId);
        if (!$user) {
            throw new RuntimeException('User not found.');
        }

        if ((string) $user['role'] === 'admin' && $status !== 'active') {
            throw new RuntimeException('Admin accounts cannot be deactivated from this endpoint.');
        }

        $updated = $this->userModel->updateStatus($userId, $status);
        if (!$updated && (string) $user['status'] !== $status) {
            throw new RuntimeException('Unable to update user status.');
        }

        $this->logService->logAdminAction(
            $adminId,
            'UPDATE_USER_STATUS',
            sprintf('Admin updated user #%d status to %s.', $userId, $status)
        );

        return $this->userModel->findById($userId) ?: $user;
    }

    public function updateUserProfile(int $adminId, int $userId, string $name, string $contactNumber): array
    {
        if ($userId <= 0) {
            throw new RuntimeException('Invalid user id.');
        }

        $user = $this->userModel->findById($userId);
        if (!$user) {
            throw new RuntimeException('User not found.');
        }

        $nameParts = array_filter(explode(' ', trim($name)));
        $firstName = array_shift($nameParts) ?: '';
        $lastName = array_pop($nameParts) ?: '';
        $middleName = implode(' ', $nameParts) ?: null;

        if ($firstName === '' && $lastName !== '') {
            $firstName = $lastName;
            $lastName = '';
        } elseif ($firstName !== '' && $lastName === '') {
            $lastName = $firstName;
        }

        $this->userModel->updateProfile($userId, $firstName, $middleName, $lastName, $contactNumber);

        $this->logService->logAdminAction(
            $adminId,
            'UPDATE_USER_PROFILE',
            sprintf('Admin updated user #%d profile (name/contact).', $userId)
        );

        return $this->userModel->findById($userId) ?: $user;
    }

    public function updateUserEmail(int $adminId, int $userId, string $email): array
    {
        if ($userId <= 0) {
            throw new RuntimeException('Invalid user id.');
        }

        $user = $this->userModel->findById($userId);
        if (!$user) {
            throw new RuntimeException('User not found.');
        }

        // Check if email is already taken by another user
        $existing = $this->userModel->findByEmail($email);
        if ($existing && (int)$existing['id'] !== $userId) {
            throw new RuntimeException('Email is already in use by another account.');
        }

        $this->userModel->updateEmail($userId, $email);

        $this->logService->logAdminAction(
            $adminId,
            'UPDATE_USER_EMAIL',
            sprintf('Admin updated user #%d email to %s.', $userId, $email)
        );

        return $this->userModel->findById($userId) ?: $user;
    }

    public function updateUserPassword(int $adminId, int $userId, string $newPassword): void
    {
        if ($userId <= 0) {
            throw new RuntimeException('Invalid user id.');
        }

        $user = $this->userModel->findById($userId);
        if (!$user) {
            throw new RuntimeException('User not found.');
        }

        $hashedPassword = password_hash($newPassword, PASSWORD_DEFAULT);
        $this->userModel->updatePasswordAndInvalidateSessions($userId, $hashedPassword);

        $this->logService->logAdminAction(
            $adminId,
            'UPDATE_USER_PASSWORD',
            sprintf('Admin updated user #%d password.', $userId)
        );
    }

    public function listStaff(): array
    {
        return $this->userModel->listByRole('staff');
    }

    public function updateStaffAvailability(int $adminId, int $staffId, string $availability): array
    {
        if ($staffId <= 0) {
            throw new RuntimeException('Invalid staff id.');
        }

        if (!in_array($availability, ['Available', 'Unavailable'], true)) {
            throw new RuntimeException('Invalid availability value.');
        }

        $staff = $this->userModel->findById($staffId);
        if (!$staff || (string) $staff['role'] !== 'staff') {
            throw new RuntimeException('Staff user not found.');
        }

        $updated = $this->userModel->updateAvailability($staffId, $availability);
        if (!$updated && (string) $staff['availability'] !== $availability) {
            throw new RuntimeException('Unable to update staff availability.');
        }

        $this->logService->logAdminAction(
            $adminId,
            'UPDATE_STAFF_AVAILABILITY',
            sprintf('Admin updated staff #%d availability to %s.', $staffId, $availability)
        );

        return $this->userModel->findById($staffId) ?: $staff;
    }

    public function listOrders(?int $limit = null, int $offset = 0): array
    {
        return array_map(
            function (array $order): array {
                $schedule = $this->deliveryScheduleService->getSlotState(
                    $order['delivery_date'] ?? null,
                    $order['time_slot'] ?? null
                );
                $isUnassigned = (string) ($order['status'] ?? '') === 'Pending'
                    || $order['assigned_staff_id'] === null;
                $orderStatus = (string) ($order['status'] ?? '');
                $isActive = in_array($orderStatus, ['Pending', 'Assigned', 'Out for Delivery'], true);

                return array_merge(
                    $order,
                    $schedule,
                    [
                        'is_unassigned' => $isUnassigned ? 1 : 0,
                        'is_active_overdue' => ($isActive && (int) $schedule['is_overdue'] === 1) ? 1 : 0,
                        'is_unassigned_overdue' => ($isActive && $isUnassigned && (int) $schedule['is_overdue'] === 1) ? 1 : 0,
                        'schedule_context' => $this->resolveScheduleContext($orderStatus, (int) $schedule['is_overdue']),
                    ]
                );
            },
            $this->orderModel->getAll($limit, $offset)
        );
    }

    /**
     * Server-side paginated order history for admin panel.
     * Supports search by order_number, id, delivery_name, delivery_phone, customer_id.
     * Supports filter by status, delivery_date range, time_slot, purchase_type.
     */
    public function getOrderHistory(array $filters, int $page = 1, int $perPage = 15): array
    {
        $safePage = max($page, 1);
        $safePerPage = max(1, min($perPage, 100));
        $totalItems = $this->orderModel->countAllFiltered($filters);
        $totalPages = max((int) ceil($totalItems / $safePerPage), 1);
        $resolvedPage = min($safePage, $totalPages);
        $offset = ($resolvedPage - 1) * $safePerPage;

        $orders = array_map(
            function (array $order): array {
                $schedule = $this->deliveryScheduleService->getSlotState(
                    $order['delivery_date'] ?? null,
                    $order['time_slot'] ?? null
                );
                $isUnassigned = (string) ($order['status'] ?? '') === 'Pending'
                    || $order['assigned_staff_id'] === null;
                $orderStatus = (string) ($order['status'] ?? '');
                $isActive = in_array($orderStatus, ['Pending', 'Assigned', 'Out for Delivery'], true);
                $items = $this->orderItemModel->getByOrder((int) $order['id']);
                $expectedReturn = $this->orderItemModel->sumExchangeQuantityByOrder((int) $order['id']);
                $delivery = $this->deliveryModel->findByOrder((int) $order['id']);

                return array_merge(
                    $order,
                    $schedule,
                    [
                        'items'                  => $items,
                        'expected_return'        => $expectedReturn,
                        'expected_empty_qty'     => (int)    ($delivery['expected_empty_qty']    ?? 0),
                        'actual_empty_qty'       => (int)    ($delivery['actual_empty_qty']      ?? 0),
                        'missing_empty_qty'      => (int)    ($delivery['missing_empty_qty']     ?? 0),
                        'additional_charge'      => (float)  ($delivery['additional_charge']     ?? 0.0),
                        'reconciliation_status'  => (string) ($delivery['reconciliation_status'] ?? 'NONE'),
                        'is_unassigned'          => $isUnassigned ? 1 : 0,
                        'is_active_overdue'      => ($isActive && (int) $schedule['is_overdue'] === 1) ? 1 : 0,
                        'is_unassigned_overdue'  => ($isActive && $isUnassigned && (int) $schedule['is_overdue'] === 1) ? 1 : 0,
                        'schedule_context'       => $this->resolveScheduleContext($orderStatus, (int) $schedule['is_overdue']),
                    ]
                );
            },
            $this->orderModel->getAllFiltered($filters, $safePerPage, $offset)
        );

        return [
            'rows' => $orders,
            'total' => $totalItems,
            'page' => $resolvedPage,
            'per_page' => $safePerPage,
            'total_pages' => $totalPages,
        ];
    }

    private function resolveScheduleContext(string $status, int $isOverdue): string
    {
        if ($isOverdue !== 1) {
            return 'NOT_OVERDUE';
        }

        if (in_array($status, ['Pending', 'Assigned', 'Out for Delivery'], true)) {
            return 'ACTIVE_BACKLOG';
        }

        if ($status === 'Delivered') {
            return 'HISTORICAL_DELIVERED';
        }

        return 'CLOSED';
    }

    public function getDashboardSnapshot(): array
    {
        $today = $this->orderModel->getDashboardTodayMetrics();
        $today['pending'] = $this->orderModel->countPendingUnassigned();

        $recentOrders = array_map(
            static function (array $order): array {
                return [
                    'order_id' => (int) $order['id'],
                    'order_number' => $order['order_number'] ?? null,
                    'customer' => (string) ($order['customer_name'] ?? 'Unknown customer'),
                    'status' => (string) $order['status'],
                    'total' => (float) $order['total_amount'],
                    'time' => $order['created_at'],
                ];
            },
            $this->orderModel->getDashboardRecentOrders(self::DASHBOARD_RECENT_ORDER_LIMIT)
        );

        $staffStatus = array_map(
            static function (array $member): array {
                return [
                    'id' => (int) $member['id'],
                    'name' => (string) $member['name'],
                    'availability' => (string) ($member['availability'] ?? 'Unavailable'),
                    'active_deliveries_count' => (int) ($member['active_deliveries_count'] ?? 0),
                ];
            },
            $this->userModel->getDashboardStaffStatus()
        );

        return [
            'today' => [
                'total_orders' => (int) ($today['total_orders'] ?? 0),
                'delivered' => (int) ($today['delivered'] ?? 0),
                'pending' => (int) ($today['pending'] ?? 0),
                'revenue' => (float) ($today['revenue'] ?? 0),
            ],
            'recent_orders' => $recentOrders,
            'staff_status' => $staffStatus,
            'low_stock' => $this->productService->listLowStockProducts(5),
        ];
    }

    public function getSettingsOverview(): array
    {
        return [
            'customers_count' => $this->userModel->countByRole('customer'),
            'riders_count' => $this->userModel->countByRole('staff'),
            'products_count' => $this->productService->countAllProducts(),
        ];
    }

    public function listDeliveries(?int $limit = null, int $offset = 0, ?int $staffId = null): array
    {
        if ($staffId !== null && $staffId <= 0) {
            throw new RuntimeException('Invalid staff id filter.');
        }

        return $this->deliveryModel->getAll($limit, $offset, $staffId);
    }

    public function assignOrderToStaff(int $adminId, int $orderId, int $staffId, ?string $notes = null): void
    {
        if ($orderId <= 0 || $staffId <= 0) {
            throw new RuntimeException('Invalid order or staff id.');
        }

        $staff = $this->userModel->findById($staffId);
        if (!$staff || (string) $staff['role'] !== 'staff') {
            throw new RuntimeException('Staff user not found.');
        }

        if ($staff['availability'] !== 'Available') {
            throw new RuntimeException('Staff must be available to be assigned an order.');
        }

        $this->deliveryService->assignOrderToStaff($orderId, $staffId, $notes);

        $this->logService->logAdminAction(
            $adminId,
            'ASSIGN_ORDER',
            sprintf('Admin assigned order #%d to staff #%d.', $orderId, $staffId)
        );
    }

    public function listProducts(?int $limit = null, int $offset = 0): array
    {
        return $this->productService->listAllProducts($limit, $offset);
    }

    public function createProduct(int $adminId, array $payload): array
    {
        $productId = $this->productService->createProduct($payload);

        $this->logService->logAdminAction(
            $adminId,
            'CREATE_PRODUCT',
            sprintf('Admin created product #%d.', $productId)
        );

        $created = $this->productService->getProductById($productId);
        if (!$created) {
            throw new RuntimeException('Unable to load created product.');
        }

        return $created;
    }

    public function updateProductStock(int $adminId, int $productId, int $stockQuantity): array
    {
        $oldProduct = $this->productService->getProductById($productId);
        if (!$oldProduct) {
            throw new RuntimeException('Product not found.');
        }
        $oldStock = (int) ($oldProduct['stock_quantity'] ?? 0);

        $this->productService->updateProductStock($productId, $stockQuantity);

        $diff = $stockQuantity - $oldStock;
        if ($diff !== 0) {
            $this->inventoryMovementModel->log(
                $productId,
                'MANUAL_ADJUSTMENT',
                abs($diff),
                null,
                null,
                sprintf('Admin explicitly set stock from %d to %d.', $oldStock, $stockQuantity),
                $adminId
            );
        }

        $this->logService->logAdminAction(
            $adminId,
            'UPDATE_PRODUCT_STOCK',
            sprintf('Admin updated product #%d stock to %d.', $productId, $stockQuantity)
        );

        $product = $this->productService->getProductById($productId);
        if (!$product) {
            throw new RuntimeException('Product not found after stock update.');
        }

        return $product;
    }

    public function adjustProductStock(int $adminId, int $productId, string $type, int $amount): array
    {
        $oldProduct = $this->productService->getProductById($productId);
        if (!$oldProduct) {
            throw new RuntimeException('Product not found.');
        }
        $oldStock = (int) ($oldProduct['stock_quantity'] ?? 0);

        $newStock = $this->productService->adjustProductStock($productId, $type, $amount);

        $diff = $newStock - $oldStock;
        if ($diff !== 0) {
            $this->inventoryMovementModel->log(
                $productId,
                'MANUAL_ADJUSTMENT',
                abs($diff),
                null,
                null,
                sprintf('Admin %s %d units via stock adjustment (old: %d, new: %d).', $type, abs($diff), $oldStock, $newStock),
                $adminId
            );
        }

        $direction = $type === 'add' ? '+' : '-';
        $this->logService->logAdminAction(
            $adminId,
            'ADJUST_PRODUCT_STOCK',
            sprintf(
                'Admin adjusted product #%d stock: %s%d units (new stock: %d).',
                $productId,
                $direction,
                $amount,
                $newStock
            )
        );

        $product = $this->productService->getProductById($productId);
        if (!$product) {
            throw new RuntimeException('Product not found after stock adjustment.');
        }

        return $product;
    }


    public function updateProductStatus(int $adminId, int $productId, string $status): array
    {
        $this->productService->updateProductStatus($productId, $status);

        $this->logService->logAdminAction(
            $adminId,
            'UPDATE_PRODUCT_STATUS',
            sprintf('Admin updated product #%d status to %s.', $productId, $status)
        );

        $product = $this->productService->getProductById($productId);
        if (!$product) {
            throw new RuntimeException('Product not found after status update.');
        }

        return $product;
    }

    public function updateProduct(int $adminId, int $productId, array $payload): array
    {
        $this->productService->updateProduct($productId, $payload);

        $this->logService->logAdminAction(
            $adminId,
            'UPDATE_PRODUCT',
            sprintf('Admin updated product #%d.', $productId)
        );

        $product = $this->productService->getProductById($productId);
        if (!$product) {
            throw new RuntimeException('Product not found after update.');
        }

        return $product;
    }

    public function deleteProduct(int $adminId, int $productId): array
    {
        $this->productService->deleteProduct($productId);

        $this->logService->logAdminAction(
            $adminId,
            'DELETE_PRODUCT',
            sprintf('Admin marked product #%d as unavailable.', $productId)
        );

        $product = $this->productService->getProductById($productId);
        if (!$product) {
            throw new RuntimeException('Product not found after delete operation.');
        }

        return $product;
    }

    public function updateProductImage(int $adminId, int $productId, array $file): array
    {
        $imagePath = $this->productService->updateImage($productId, $file);

        $this->logService->logAdminAction(
            $adminId,
            'UPDATE_PRODUCT_IMAGE',
            sprintf('Admin updated image for product #%d to %s.', $productId, $imagePath)
        );

        $product = $this->productService->getProductById($productId);
        if (!$product) {
            throw new RuntimeException('Product not found after image update.');
        }

        return $product;
    }

    public function getEmptyTankMonitoring(): array
    {
        return $this->reportService->getEmptyTankMonitoring();
    }

    public function listActivityLogs(?int $userId = null, ?string $startDate = null, ?string $endDate = null, ?int $limit = null, int $offset = 0): array
    {
        if ($userId !== null && $userId <= 0) {
            throw new RuntimeException('Invalid user id filter.');
        }

        return $this->logService->listActivityLogs($userId, $startDate, $endDate, $limit, $offset);
    }

    public function getActivityLogsSnapshot(
        ?int $userId = null,
        ?string $startDate = null,
        ?string $endDate = null,
        ?string $action = null,
        ?string $query = null,
        ?string $referenceType = null,
        ?int $page = null,
        ?int $perPage = null
    ): array {
        if ($userId !== null && $userId <= 0) {
            throw new RuntimeException('Invalid user id filter.');
        }

        $safePage = $page !== null && $page > 0 ? $page : 1;
        $safePerPage = $perPage !== null && $perPage > 0 ? $perPage : 10;
        $offset = ($safePage - 1) * $safePerPage;
        $totalItems = $this->logService->countFilteredActivityLogs($userId, $startDate, $endDate, $action, $query, $referenceType);
        $totalPages = max((int) ceil($totalItems / $safePerPage), 1);
        $resolvedPage = min($safePage, $totalPages);

        if ($resolvedPage !== $safePage) {
            $offset = ($resolvedPage - 1) * $safePerPage;
        }

        $logs = $this->logService->listFilteredActivityLogs(
            $userId,
            $startDate,
            $endDate,
            $action,
            $query,
            $referenceType,
            $safePerPage,
            $offset
        );

        return [
            'rows' => $logs,
            'total' => $totalItems,
            'page' => $resolvedPage,
            'per_page' => $safePerPage,
            'total_pages' => $totalPages,
        ];
    }
}
