<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../middleware/auth_jwt.php';
require_once __DIR__ . '/../middleware/role_check.php';
require_once __DIR__ . '/../middleware/validation.php';
require_once __DIR__ . '/../services/AdminService.php';
require_once __DIR__ . '/../services/DatabaseBackupService.php';
require_once __DIR__ . '/../services/ReportService.php';
require_once __DIR__ . '/../services/ServiceAreaService.php';
require_once __DIR__ . '/../services/SettingsService.php';

$action = $segments[1] ?? null;
if ($action === null) {
    error_response('Invalid admin route.', 404);
}

$authUser = require_auth();
enforce_roles((string) $authUser['role'], ['admin']);

$adminService = new AdminService();
$adminId = (int) $authUser['id'];
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');

$page = isset($_GET['page']) ? sanitize_int_input($_GET['page']) : null;
$perPage = isset($_GET['per_page']) ? sanitize_int_input($_GET['per_page']) : null;
$limit = null;
$offset = 0;

if ($action !== 'activity-logs' && ($page !== null || $perPage !== null)) {
    if ($page === null || $page <= 0) {
        error_response('Invalid page.', 422);
    }

    if ($perPage === null || $perPage <= 0 || $perPage > 100) {
        error_response('Invalid per_page. Use 1 to 100.', 422);
    }

    $limit = $perPage;
    $offset = ($page - 1) * $perPage;
}

switch ($action) {
    case 'dashboard':
        if ($method !== 'GET') {
            header('Allow: GET');
            error_response('Method not allowed.', 405);
        }

        try {
            $snapshot = $adminService->getDashboardSnapshot();
            success_response($snapshot, 'Dashboard snapshot retrieved successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to retrieve dashboard snapshot at the moment.', 500);
        }
        break;

    case 'settings':
        $settingsService = new SettingsService();
        $settingsSubAction = $segments[2] ?? null;

        if ($settingsSubAction === 'overview') {
            if ($method !== 'GET') {
                header('Allow: GET');
                error_response('Method not allowed.', 405);
            }

            try {
                success_response(
                    ['overview' => $adminService->getSettingsOverview()],
                    'Settings overview retrieved successfully.'
                );
            } catch (RuntimeException $e) {
                error_response($e->getMessage(), 422);
            } catch (Throwable $e) {
                error_response('Unable to retrieve settings overview at the moment.', 500);
            }
            break;
        }

        if ($settingsSubAction === 'backup') {
            if ($method !== 'GET') {
                header('Allow: GET');
                error_response('Method not allowed.', 405);
            }

            try {
                enforce_roles((string) $authUser['role'], ['admin']);
                if (function_exists('set_time_limit')) {
                    set_time_limit(0);
                }
                $format = isset($_GET['format']) ? sanitize_string($_GET['format']) : 'sql';
                $backupService = new DatabaseBackupService();
                $metadata = $backupService->getBackupMetadata($format);
                header('Content-Type: ' . $metadata['content_type']);
                header('Content-Disposition: attachment; filename="' . addslashes($metadata['filename']) . '"');
                header('Cache-Control: no-store, no-cache, must-revalidate');
                $output = fopen('php://output', 'wb');
                if ($output === false) {
                    throw new RuntimeException('Unable to open backup output stream.');
                }
                $backupService->streamBackup($format, static function (string $chunk) use ($output): void {
                    fwrite($output, $chunk);
                });
                fclose($output);
                exit;
            } catch (InvalidArgumentException|RuntimeException $e) {
                error_response($e->getMessage(), 422);
            } catch (Throwable $e) {
                error_response('Unable to generate database backup at the moment.', 500);
            }
        }

        if ($settingsSubAction !== null) {
            error_response('Invalid admin settings route.', 404);
        }

        switch ($method) {
            case 'GET':
                try {
                    success_response(
                        ['settings' => $settingsService->getAll()],
                        'Settings retrieved successfully.'
                    );
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to retrieve settings at the moment.', 500);
                }
                break;

            case 'PUT':
                $payload = get_json_input();
                $requiredKeys = [
                    'delivery_fee',
                    'opening_time',
                    'closing_time',
                    'contact_email',
                    'contact_phone',
                    'session_timeout_seconds',
                    'reward_distribution_mode',
                    'reward_enabled',
                ];
                // reward_fixed_product_id is optional — may be absent or null.
                $allowedKeys = array_merge($requiredKeys, ['reward_fixed_product_id']);
                $unexpectedKeys = array_diff(array_keys($payload), $allowedKeys);
                if ($unexpectedKeys !== []) {
                    error_response('Unsupported settings keys: ' . implode(', ', $unexpectedKeys) . '.', 422);
                }
                validate_required_fields($payload, $requiredKeys);

                $rewardMode = sanitize_string($payload['reward_distribution_mode']);
                $rewardFixedProductIdRaw = $payload['reward_fixed_product_id'] ?? null;

                // Server-side validation: when mode is fixed, the product must exist,
                // be marked is_reward = 1, and have status = 'available'.
                if ($rewardMode === 'fixed') {
                    require_once __DIR__ . '/../services/ProductService.php';
                    $fixedProductId = sanitize_int_input($rewardFixedProductIdRaw ?? 0);
                    if ($fixedProductId <= 0) {
                        error_response('A reward product must be selected when distribution mode is "fixed".', 422);
                    }

                    $rewardProductService = new ProductService();
                    $fixedProduct = $rewardProductService->getProductById($fixedProductId);
                    if (
                        !$fixedProduct ||
                        (string) ($fixedProduct['status'] ?? '') !== 'available' ||
                        !Product::isRewardRecord($fixedProduct)
                    ) {
                        error_response('The selected fixed reward product does not exist or is not an available reward item.', 422);
                    }
                }

                try {
                    $settings = $settingsService->setMany([
                        'delivery_fee'             => $payload['delivery_fee'],
                        'opening_time'             => $payload['opening_time'],
                        'closing_time'             => $payload['closing_time'],
                        'contact_email'            => $payload['contact_email'],
                        'contact_phone'            => $payload['contact_phone'],
                        'session_timeout_seconds'  => $payload['session_timeout_seconds'],
                        'reward_enabled'           => $payload['reward_enabled'],
                        'reward_distribution_mode' => $payload['reward_distribution_mode'],
                        // Preserve stored value when mode is random (null keeps previous).
                        'reward_fixed_product_id'  => $rewardFixedProductIdRaw ?? null,
                    ]);
                    success_response(['settings' => $settings], 'Settings updated successfully.');
                } catch (InvalidArgumentException|RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to update settings at the moment.', 500);
                }
                break;

            default:
                header('Allow: GET, PUT');
                error_response('Method not allowed.', 405);
        }
        break;

    case 'service-areas':
        $serviceAreaService = new ServiceAreaService();
        $areaIdSegment = $segments[2] ?? null;

        switch ($method) {
            case 'GET':
                if ($areaIdSegment !== null) {
                    error_response('Invalid admin service areas route.', 404);
                }

                try {
                    success_response(
                        ['service_areas' => $serviceAreaService->listAreas()],
                        'Service areas retrieved successfully.'
                    );
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to retrieve service areas at the moment.', 500);
                }
                break;

            case 'POST':
                if ($areaIdSegment !== null) {
                    error_response('Invalid admin service areas route.', 404);
                }

                $payload = get_json_input();
                validate_required_fields($payload, ['barangay_name', 'city', 'status']);

                try {
                    $area = $serviceAreaService->createArea($adminId, [
                        'barangay_name' => sanitize_string($payload['barangay_name']),
                        'city' => sanitize_string($payload['city']),
                        'status' => sanitize_string($payload['status']),
                    ]);
                    success_response(['service_area' => $area], 'Service area created successfully.', 201);
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to create service area at the moment.', 500);
                }
                break;

            case 'PUT':
                if ($areaIdSegment === null) {
                    error_response('Invalid admin service areas route.', 404);
                }

                $areaId = sanitize_int_input($areaIdSegment);
                if ($areaId <= 0) {
                    error_response('Invalid service area id.', 422);
                }

                $payload = get_json_input();
                validate_required_fields($payload, ['barangay_name', 'city', 'status']);

                try {
                    $area = $serviceAreaService->updateArea($adminId, $areaId, [
                        'barangay_name' => sanitize_string($payload['barangay_name']),
                        'city' => sanitize_string($payload['city']),
                        'status' => sanitize_string($payload['status']),
                    ]);
                    success_response(['service_area' => $area], 'Service area updated successfully.');
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to update service area at the moment.', 500);
                }
                break;

            case 'PATCH':
                if ($areaIdSegment === null) {
                    error_response('Invalid admin service areas route.', 404);
                }

                $areaId = sanitize_int_input($areaIdSegment);
                if ($areaId <= 0) {
                    error_response('Invalid service area id.', 422);
                }

                $payload = get_json_input();
                validate_required_fields($payload, ['status']);

                try {
                    $area = $serviceAreaService->updateAreaStatus(
                        $adminId,
                        $areaId,
                        sanitize_string($payload['status'])
                    );
                    success_response(['service_area' => $area], 'Service area status updated successfully.');
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to update service area status at the moment.', 500);
                }
                break;

            default:
                header('Allow: GET, POST, PUT, PATCH');
                error_response('Method not allowed.', 405);
        }
        break;

    case 'users':
        switch ($method) {
            case 'GET':
                $roleFilter = isset($_GET['role']) ? sanitize_string($_GET['role']) : null;
                if ($roleFilter !== null && $roleFilter !== '') {
                    validate_allowed_value('role', $roleFilter, ['customer', 'staff', 'admin']);
                }

                try {
                    $users = $adminService->listUsers($roleFilter);
                    success_response(['users' => $users], 'Users retrieved successfully.');
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to retrieve users at the moment.', 500);
                }
                break;

            case 'PATCH':
                $payload = get_json_input();
                validate_required_fields($payload, ['user_id']);

                $userId = sanitize_int_input($payload['user_id']);
                if ($userId <= 0) {
                    error_response('Invalid user id.', 422);
                }

                if (isset($payload['name']) || isset($payload['contact_number'])) {
                    // Edit profile (name + contact_number)
                    validate_required_fields($payload, ['name', 'contact_number']);
                    try {
                        $user = $adminService->updateUserProfile(
                            $adminId,
                            $userId,
                            sanitize_string($payload['name']),
                            sanitize_string($payload['contact_number'])
                        );
                        success_response(['user' => $user], 'User profile updated successfully.');
                    } catch (RuntimeException $e) {
                        error_response($e->getMessage(), 422);
                    } catch (Throwable $e) {
                        error_response('Unable to update user profile at the moment.', 500);
                    }
                } elseif (isset($payload['email'])) {
                    // Change email
                    try {
                        $user = $adminService->updateUserEmail(
                            $adminId,
                            $userId,
                            sanitize_email_input($payload['email'])
                        );
                        success_response(['user' => $user], 'User email updated successfully.');
                    } catch (RuntimeException $e) {
                        error_response($e->getMessage(), 422);
                    } catch (Throwable $e) {
                        error_response('Unable to update user email at the moment.', 500);
                    }
                } elseif (isset($payload['new_password'])) {
                    // Change password
                    try {
                        $adminService->updateUserPassword(
                            $adminId,
                            $userId,
                            (string) $payload['new_password']
                        );
                        success_response([], 'User password updated successfully.');
                    } catch (RuntimeException $e) {
                        error_response($e->getMessage(), 422);
                    } catch (Throwable $e) {
                        error_response('Unable to update user password at the moment.', 500);
                    }
                } else {
                    // Status toggle (default)
                    validate_required_fields($payload, ['status']);
                    $status = sanitize_string($payload['status']);
                    validate_allowed_value('status', $status, ['active', 'inactive']);
                    try {
                        $user = $adminService->updateUserStatus($adminId, $userId, $status);
                        success_response(['user' => $user], 'User status updated successfully.');
                    } catch (RuntimeException $e) {
                        error_response($e->getMessage(), 422);
                    } catch (Throwable $e) {
                        error_response('Unable to update user status at the moment.', 500);
                    }
                }
                break;

            default:
                header('Allow: GET, PATCH');
                error_response('Method not allowed.', 405);
        }
        break;

    case 'staff':
        switch ($method) {
            case 'GET':
                try {
                    $staff = $adminService->listStaff();
                    success_response(['staff' => $staff], 'Staff retrieved successfully.');
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to retrieve staff at the moment.', 500);
                }
                break;

            case 'PATCH':
                $payload = get_json_input();
                validate_required_fields($payload, ['staff_id', 'availability']);

                $staffId = sanitize_int_input($payload['staff_id']);
                if ($staffId <= 0) {
                    error_response('Invalid staff id.', 422);
                }

                $availability = sanitize_string($payload['availability']);
                validate_allowed_value('availability', $availability, ['Available', 'Unavailable']);

                try {
                    $staff = $adminService->updateStaffAvailability($adminId, $staffId, $availability);
                    success_response(['staff' => $staff], 'Staff availability updated successfully.');
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to update staff availability at the moment.', 500);
                }
                break;

            default:
                header('Allow: GET, PATCH');
                error_response('Method not allowed.', 405);
        }
        break;

    case 'orders':
        switch ($method) {
            case 'GET':
                try {
                    $orders = $adminService->listOrders($limit, $offset);
                    success_response(['orders' => $orders], 'Orders retrieved successfully.');
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to retrieve orders at the moment.', 500);
                }
                break;

            default:
                header('Allow: GET');
                error_response('Method not allowed.', 405);
        }
        break;

    case 'order-history':
        if ($method !== 'GET') {
            header('Allow: GET');
            error_response('Method not allowed.', 405);
        }

        $query = isset($_GET['q']) ? trim(sanitize_string($_GET['q'])) : null;
        $orderId = isset($_GET['order_id']) ? sanitize_int_input($_GET['order_id']) : null;
        $customerId = isset($_GET['customer_id']) ? sanitize_int_input($_GET['customer_id']) : null;
        $statusFilter = isset($_GET['status']) ? trim(sanitize_string($_GET['status'])) : null;
        $startDate = isset($_GET['start_date']) ? sanitize_string($_GET['start_date']) : null;
        $endDate = isset($_GET['end_date']) ? sanitize_string($_GET['end_date']) : null;
        $timeSlotFilter = isset($_GET['time_slot']) ? trim(sanitize_string($_GET['time_slot'])) : null;
        $purchaseTypeFilter = isset($_GET['purchase_type']) ? trim(sanitize_string($_GET['purchase_type'])) : null;
        $historyPage = $page !== null && $page > 0 ? $page : 1;
        $historyPerPage = $perPage !== null ? max(1, min($perPage, 100)) : 15;

        if ($statusFilter !== null && $statusFilter !== '') {
            validate_allowed_value('status', $statusFilter, ['Pending', 'Assigned', 'Out for Delivery', 'Delivered', 'Completed', 'Failed', 'Cancelled']);
        }

        if ($timeSlotFilter !== null && $timeSlotFilter !== '') {
            validate_allowed_value('time_slot', $timeSlotFilter, ['MORNING', 'AFTERNOON', 'EVENING']);
        }

        if ($purchaseTypeFilter !== null && $purchaseTypeFilter !== '') {
            validate_allowed_value('purchase_type', $purchaseTypeFilter, ['EXCHANGE', 'PURCHASE']);
        }

        if ($startDate !== null && $startDate !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $startDate) !== 1) {
            error_response('Invalid start_date format. Use YYYY-MM-DD.', 422);
        }

        if ($endDate !== null && $endDate !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $endDate) !== 1) {
            error_response('Invalid end_date format. Use YYYY-MM-DD.', 422);
        }

        if ($query !== null && $query !== '' && !is_numeric($query) && mb_strlen($query) < 2) {
            error_response('Search query must be at least 2 characters.', 422);
        }

        try {
            $filters = [
                'q'             => $query,
                'order_id'      => $orderId,
                'customer_id'   => $customerId,
                'status'        => $statusFilter,
                'start_date'    => $startDate,
                'end_date'      => $endDate,
                'time_slot'     => $timeSlotFilter,
                'purchase_type' => $purchaseTypeFilter,
            ];

            $snapshot = $adminService->getOrderHistory($filters, $historyPage, $historyPerPage);
            success_response($snapshot, 'Order history retrieved successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to retrieve order history at the moment.', 500);
        }
        break;

    case 'assign-order':
        if ($method !== 'POST') {
            header('Allow: POST');
            error_response('Method not allowed.', 405);
        }

        $payload = get_json_input();
        validate_required_fields($payload, ['order_id', 'staff_id']);

        $orderId = sanitize_int_input($payload['order_id']);
        $staffId = sanitize_int_input($payload['staff_id']);
        $notes = sanitize_nullable_string($payload['notes'] ?? null);

        if ($orderId <= 0 || $staffId <= 0) {
            error_response('Invalid order or staff id.', 422);
        }

        try {
            $adminService->assignOrderToStaff($adminId, $orderId, $staffId, $notes);
            success_response([], 'Order assigned successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to assign order at the moment.', 500);
        }
        break;

    case 'products':
        $productIdSegment = $segments[2] ?? null;
        $subAction = $segments[3] ?? null;

        switch ($method) {
            case 'GET':
                // GET /admin/products — list all products
                if ($productIdSegment === null && $subAction === null) {
                    try {
                        $products = $adminService->listProducts($limit, $offset);
                        success_response(['products' => $products], 'Products retrieved successfully.');
                    } catch (RuntimeException $e) {
                        error_response($e->getMessage(), 422);
                    } catch (Throwable $e) {
                        error_response('Unable to retrieve products at the moment.', 500);
                    }
                    break;
                }

                // GET /admin/products/{id}/movements — inventory movement history for one product
                if ($productIdSegment !== null && $subAction === 'movements') {
                    require_once __DIR__ . '/../models/InventoryMovement.php';

                    $productId = sanitize_int_input($productIdSegment);
                    if ($productId <= 0) {
                        error_response('Invalid product id.', 422);
                    }

                    try {
                        $movementModel = new InventoryMovement();
                        $movements = $movementModel->getByProduct($productId, $limit ?: 50, $offset);
                        success_response(
                            ['movements' => $movements],
                            'Inventory movements retrieved successfully.'
                        );
                    } catch (Throwable $e) {
                        error_response('Unable to retrieve inventory movements at the moment.', 500);
                    }
                    break;
                }

                error_response('Invalid admin products route.', 404);
                break;

            case 'POST':
                if ($productIdSegment !== null || $subAction !== null) {
                    if ($productIdSegment === null || $productIdSegment === '' || $subAction !== 'image') {
                        error_response('Invalid admin products route.', 404);
                    }

                    $productId = sanitize_int_input($productIdSegment);
                    if ($productId <= 0) {
                        error_response('Invalid product id.', 422);
                    }

                    if (!isset($_FILES['image']) || !is_array($_FILES['image'])) {
                        error_response('Missing image upload.', 422);
                    }

                    try {
                        $product = $adminService->updateProductImage($adminId, $productId, $_FILES['image']);
                        success_response(['product' => $product], 'Product image updated successfully.');
                    } catch (RuntimeException $e) {
                        error_response($e->getMessage(), 422);
                    } catch (Throwable $e) {
                        error_response('Unable to update product image at the moment.', 500);
                    }
                }

                $payload = get_json_input();
                validate_required_fields($payload, ['name', 'price_with_return', 'price_without_return']);

                $payload['name'] = sanitize_string($payload['name']);
                $payload['description'] = sanitize_nullable_string($payload['description'] ?? null);
                $payload['size'] = sanitize_nullable_string($payload['size'] ?? null);
                $payload['price_with_return'] = sanitize_float_input($payload['price_with_return']);
                $payload['price_without_return'] = sanitize_float_input($payload['price_without_return']);
                $payload['stock_quantity'] = sanitize_int_input($payload['stock_quantity'] ?? 0);
                $payload['status'] = isset($payload['status']) ? sanitize_string($payload['status']) : 'available';
                $payload['image'] = sanitize_nullable_string($payload['image'] ?? null);
                $payload['is_reward'] = sanitize_bool_input($payload['is_reward'] ?? false);

                if ($payload['price_with_return'] < 0 || $payload['price_without_return'] < 0) {
                    error_response('Product prices cannot be negative.', 422);
                }

                validate_allowed_value('status', $payload['status'], ['available', 'unavailable']);

                try {
                    $product = $adminService->createProduct($adminId, $payload);
                    success_response(['product' => $product], 'Product created successfully.', 201);
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to create product at the moment.', 500);
                }
                break;

            case 'PUT':
                if ($productIdSegment === null || $productIdSegment === '' || $subAction !== null) {
                    error_response('Invalid admin products route.', 404);
                }

                $productId = sanitize_int_input($productIdSegment);
                if ($productId <= 0) {
                    error_response('Invalid product id.', 422);
                }

                $payload = get_json_input();
                validate_required_fields($payload, ['name', 'price_with_return', 'price_without_return', 'stock_quantity', 'status']);

                $payload['name'] = sanitize_string($payload['name']);
                $payload['description'] = sanitize_nullable_string($payload['description'] ?? null);
                $payload['size'] = sanitize_nullable_string($payload['size'] ?? null);
                $payload['price_with_return'] = sanitize_float_input($payload['price_with_return']);
                $payload['price_without_return'] = sanitize_float_input($payload['price_without_return']);
                $payload['stock_quantity'] = sanitize_int_input($payload['stock_quantity']);
                $payload['status'] = sanitize_string($payload['status']);
                $payload['is_reward'] = sanitize_bool_input($payload['is_reward'] ?? false);

                if ($payload['price_with_return'] < 0 || $payload['price_without_return'] < 0) {
                    error_response('Product prices cannot be negative.', 422);
                }

                if ($payload['stock_quantity'] < 0) {
                    error_response('Stock quantity cannot be negative.', 422);
                }

                validate_allowed_value('status', $payload['status'], ['available', 'unavailable']);

                try {
                    $product = $adminService->updateProduct($adminId, $productId, $payload);
                    success_response(['product' => $product], 'Product updated successfully.');
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to update product at the moment.', 500);
                }
                break;

            case 'PATCH':
                if ($productIdSegment !== null || $subAction !== null) {
                    error_response('Invalid admin products route.', 404);
                }

                $payload = get_json_input();
                validate_required_fields($payload, ['action', 'product_id']);

                $actionValue = sanitize_string($payload['action']);
                $productId = sanitize_int_input($payload['product_id']);

                if ($productId <= 0) {
                    error_response('Invalid product id.', 422);
                }

                try {
                    if ($actionValue === 'stock') {
                        validate_required_fields($payload, ['stock_quantity']);
                        $stockQuantity = sanitize_int_input($payload['stock_quantity']);

                        if ($stockQuantity < 0) {
                            error_response('Stock quantity cannot be negative.', 422);
                        }

                        $product = $adminService->updateProductStock($adminId, $productId, $stockQuantity);
                        success_response(['product' => $product], 'Product stock updated successfully.');
                    }

                    if ($actionValue === 'adjust_stock') {
                        validate_required_fields($payload, ['adjustment_type', 'amount']);
                        $adjustmentType = sanitize_string($payload['adjustment_type']);
                        $amount = sanitize_int_input($payload['amount']);

                        validate_allowed_value('adjustment_type', $adjustmentType, ['add', 'deduct']);

                        if ($amount <= 0) {
                            error_response('Adjustment amount must be greater than zero.', 422);
                        }

                        $product = $adminService->adjustProductStock($adminId, $productId, $adjustmentType, $amount);
                        $verb = $adjustmentType === 'add' ? 'added to' : 'deducted from';
                        success_response(['product' => $product], 'Stock ' . $verb . ' product successfully.');
                    }

                    if ($actionValue === 'status') {
                        validate_required_fields($payload, ['status']);
                        $status = sanitize_string($payload['status']);
                        validate_allowed_value('status', $status, ['available', 'unavailable']);

                        $product = $adminService->updateProductStatus($adminId, $productId, $status);
                        success_response(['product' => $product], 'Product status updated successfully.');
                    }

                    if ($actionValue === 'restock') {
                        require_once __DIR__ . '/../services/RestockService.php';
                        validate_required_fields($payload, ['quantity']);
                        $quantity = sanitize_int_input($payload['quantity']);

                        if ($quantity <= 0) {
                            error_response('Restock quantity must be greater than zero.', 422);
                        }

                        $restockService = new RestockService();
                        // Correct order: restockProduct(productId, quantity, adminId)
                        $product = $restockService->restockProduct($productId, $quantity, $adminId);
                        success_response(['product' => $product], 'Product restocked successfully.');
                    }

                    error_response('Invalid action. Allowed: stock, adjust_stock, status, restock.', 422);
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to update product at the moment.', 500);
                }
                break;

            case 'DELETE':
                if ($productIdSegment === null || $productIdSegment === '' || $subAction !== null) {
                    error_response('Invalid admin products route.', 404);
                }

                $productId = sanitize_int_input($productIdSegment);
                if ($productId <= 0) {
                    error_response('Invalid product id.', 422);
                }

                try {
                    $product = $adminService->deleteProduct($adminId, $productId);
                    success_response(['product' => $product], 'Product marked as unavailable successfully.');
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to delete product at the moment.', 500);
                }
                break;

            default:
                header('Allow: GET, POST, PUT, PATCH, DELETE');
                error_response('Method not allowed.', 405);
        }
        break;

    case 'empty-tanks':
        if ($method !== 'GET') {
            header('Allow: GET');
            error_response('Method not allowed.', 405);
        }

        try {
            $monitoring = $adminService->getEmptyTankMonitoring();
            success_response(['monitoring' => $monitoring], 'Empty tank monitoring retrieved successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to retrieve empty tank monitoring at the moment.', 500);
        }
        break;

    case 'tanks':
        if ($method !== 'GET') {
            header('Allow: GET');
            error_response('Method not allowed.', 405);
        }

        $subAction = $segments[2] ?? null;
        if ($subAction !== 'missing') {
            error_response('Invalid tanks route.', 404);
        }

        $reportService = new ReportService();

        try {
            $report = $reportService->getMissingTankReport();
            success_response($report, 'Missing tank report retrieved successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to retrieve missing tank report at the moment.', 500);
        }
        break;

    case 'deliveries':
        if ($method !== 'GET') {
            header('Allow: GET');
            error_response('Method not allowed.', 405);
        }

        $staffIdFilter = isset($_GET['staff_id']) ? sanitize_int_input($_GET['staff_id']) : null;

        try {
            $deliveries = $adminService->listDeliveries($limit, $offset, $staffIdFilter);
            success_response(['deliveries' => $deliveries], 'Deliveries retrieved successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to retrieve deliveries at the moment.', 500);
        }
        break;

    case 'activity-logs':
        if ($method !== 'GET') {
            header('Allow: GET');
            error_response('Method not allowed.', 405);
        }

        $userId = isset($_GET['user_id']) ? sanitize_int_input($_GET['user_id']) : null;
        $startDate = isset($_GET['start_date']) ? sanitize_string($_GET['start_date']) : null;
        $endDate = isset($_GET['end_date']) ? sanitize_string($_GET['end_date']) : null;
        $actionFilter = isset($_GET['action']) ? trim(sanitize_string($_GET['action'])) : null;
        $referenceType = isset($_GET['reference_type']) ? trim(sanitize_string($_GET['reference_type'])) : null;
        $query = isset($_GET['q']) ? trim(sanitize_string($_GET['q'])) : null;
        $logsPage = $page !== null && $page > 0 ? $page : 1;
        $logsPerPage = $perPage !== null ? max(1, min($perPage, 50)) : 10;

        if ($userId !== null && $userId <= 0) {
            error_response('Invalid user_id filter.', 422);
        }

        if ($startDate !== null && $startDate !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $startDate) !== 1) {
            error_response('Invalid start_date format. Use YYYY-MM-DD.', 422);
        }

        if ($endDate !== null && $endDate !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $endDate) !== 1) {
            error_response('Invalid end_date format. Use YYYY-MM-DD.', 422);
        }

        if ($query !== null && $query !== '' && !is_numeric($query) && mb_strlen($query) < 2) {
            error_response('Search query must be at least 2 characters.', 422);
        }

        try {
            $logsSnapshot = $adminService->getActivityLogsSnapshot(
                $userId,
                $startDate,
                $endDate,
                $actionFilter,
                $query,
                $referenceType,
                $logsPage,
                $logsPerPage
            );
            success_response($logsSnapshot, 'Activity logs retrieved successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to retrieve activity logs at the moment.', 500);
        }
        break;

    case 'reports':
        if ($method !== 'GET') {
            header('Allow: GET');
            error_response('Method not allowed.', 405);
        }

        $reportService = new ReportService();
        $subAction = $segments[2] ?? null;
        $startDate = isset($_GET['start_date']) ? sanitize_string($_GET['start_date']) : null;
        $endDate = isset($_GET['end_date']) ? sanitize_string($_GET['end_date']) : null;

        if ($startDate !== null && $startDate !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $startDate) !== 1) {
            error_response('Invalid start_date format. Use YYYY-MM-DD.', 422);
        }

        if ($endDate !== null && $endDate !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $endDate) !== 1) {
            error_response('Invalid end_date format. Use YYYY-MM-DD.', 422);
        }

        try {
            if ($subAction === 'analytics') {
                $analytics = $reportService->getFullAnalytics($startDate, $endDate);
                success_response(['analytics' => $analytics], 'Analytics retrieved successfully.');
            }

            if ($subAction === 'orders') {
                $report = $reportService->getOrdersReport($startDate, $endDate);
                success_response($report, 'Order reports generated successfully.');
            }

            if ($subAction === 'deliveries') {
                $report = $reportService->getDeliveriesReport($startDate, $endDate);
                success_response($report, 'Delivery reports generated successfully.');
            }

            if ($subAction === 'sales') {
                $report = $reportService->getSalesReport($startDate, $endDate);
                success_response($report, 'Sales reports generated successfully.');
            }

            if ($subAction !== null && $subAction !== '') {
                error_response('Invalid reports route.', 404);
            }

            $summary = $reportService->getSummary();
            success_response(['summary' => $summary], 'Reports generated successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to generate reports at the moment.', 500);
        }
        break;

    case 'reward-products':
        // GET /admin/reward-products — list available reward items for the
        // admin settings dropdown (is_reward = 1 AND status = 'available').
        if ($method !== 'GET') {
            header('Allow: GET');
            error_response('Method not allowed.', 405);
        }

        require_once __DIR__ . '/../services/ProductService.php';

        try {
            $rewardProductService = new ProductService();
            $rewardProducts = $rewardProductService->listRewardProducts();
            success_response(['products' => $rewardProducts], 'Reward products retrieved successfully.');
        } catch (Throwable $e) {
            error_response('Unable to retrieve reward products at the moment.', 500);
        }
        break;

    case 'profile':
        // Delegate admin profile actions (/api/admin/profile/*) to the shared profile route.
        // This prevents 'Invalid admin route.' for callers (e.g. Postman) that prefix with /admin/.
        // Re-index $segments so profile.php reads sub-actions correctly:
        //   /api/admin/profile/password -> segments was ['admin','profile','password']
        //   After re-index: ['profile','password'] so $segments[1] = 'password'
        $segments = array_values(array_slice($segments, 1));
        require_once __DIR__ . '/../routes/profile.php';
        break;

    default:
        error_response('Invalid admin route.', 404);
}
