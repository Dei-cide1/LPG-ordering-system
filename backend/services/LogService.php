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
}
