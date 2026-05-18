<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/ActivityLog.php';

class LogService
{
    private ActivityLog $activityLogModel;

    public function __construct()
    {
        $this->activityLogModel = new ActivityLog();
    }

    public function logAdminAction(int $adminUserId, string $action, string $description): int
    {
        if ($adminUserId <= 0) {
            throw new RuntimeException('Invalid admin user id for logging.');
        }

        return $this->activityLogModel->insertLog($action, $description, $adminUserId);
    }

    /**
     * Log a system-generated warning with no human actor (user_id = NULL).
     * Used for automated fallback events that admins should be aware of,
     * such as when a configured fixed reward product no longer exists.
     */
    public function logSystemWarning(string $action, string $description): int
    {
        return $this->activityLogModel->insertLog($action, $description, null);
    }

    public function logOrderStatusChange(int $actorUserId, int $orderId, string $fromStatus, string $toStatus): int
    {
        if ($actorUserId <= 0) {
            throw new RuntimeException('Invalid actor user id for order status logging.');
        }

        $action = 'ORDER_STATUS_CHANGE';
        $description = sprintf(
            'Order #%d status changed from %s to %s.',
            $orderId,
            $fromStatus,
            $toStatus
        );

        return $this->activityLogModel->insertLog($action, $description, $actorUserId);
    }

    public function logPasswordResetAction(int $actorUserId, string $action, string $description): int
    {
        if ($actorUserId <= 0) {
            throw new RuntimeException('Invalid actor user id for password reset logging.');
        }

        return $this->activityLogModel->insertLog($action, $description, $actorUserId);
    }

    public function logCustomerOrderAction(int $actorUserId, string $action, int $orderId, string $description): int
    {
        if ($actorUserId <= 0 || $orderId <= 0) {
            throw new RuntimeException('Invalid actor user id or order id for customer order logging.');
        }

        return $this->activityLogModel->insertLog(
            $action,
            sprintf('Order #%d: %s', $orderId, $description),
            $actorUserId
        );
    }

    public function hasRecentCustomerOrderAction(int $actorUserId, string $action, int $orderId, int $cooldownSeconds): bool
    {
        if ($actorUserId <= 0 || $orderId <= 0 || $cooldownSeconds <= 0) {
            return false;
        }

        $cutoff = date('Y-m-d H:i:s', time() - $cooldownSeconds);
        return $this->activityLogModel->hasRecentAction($actorUserId, $action, 'Order #' . $orderId . ':', $cutoff);
    }

    public function listActivityLogs(?int $userId = null, ?string $startDate = null, ?string $endDate = null, ?int $limit = null, int $offset = 0): array
    {
        return $this->activityLogModel->getFiltered($userId, $startDate, $endDate, $limit, $offset);
    }

    public function listFilteredActivityLogs(
        ?int $userId = null,
        ?string $startDate = null,
        ?string $endDate = null,
        ?string $action = null,
        ?string $query = null,
        ?string $referenceType = null,
        ?int $limit = null,
        int $offset = 0
    ): array {
        return $this->activityLogModel->getFilteredWithReferenceType(
            $userId,
            $startDate,
            $endDate,
            $action,
            $query,
            $referenceType,
            $limit,
            $offset
        );
    }

    public function countFilteredActivityLogs(
        ?int $userId = null,
        ?string $startDate = null,
        ?string $endDate = null,
        ?string $action = null,
        ?string $query = null,
        ?string $referenceType = null
    ): int {
        return $this->activityLogModel->countFilteredAdvanced(
            $userId,
            $startDate,
            $endDate,
            $action,
            $query,
            $referenceType
        );
    }
}
