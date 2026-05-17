<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/User.php';
require_once __DIR__ . '/DeliveryService.php';

class StaffService
{
    private DeliveryService $deliveryService;
    private User $userModel;

    public function __construct()
    {
        $this->deliveryService = new DeliveryService();
        $this->userModel = new User();
    }

    public function getAssignedDeliveries(int $staffId, ?string $status = null, ?int $limit = null, int $offset = 0): array
    {
        $this->assertStaffUser($staffId);

        $normalizedStatuses = $this->deliveryService->normalizeStaffDeliveryStatusFilter($status);

        return $this->deliveryService->getStaffDeliveryQueue($staffId, $normalizedStatuses, $limit, $offset);
    }

    public function startDelivery(int $staffId, int $orderId): void
    {
        $this->assertStaffUser($staffId);

        if ($orderId <= 0) {
            throw new RuntimeException('Invalid order id.');
        }

        $this->deliveryService->startDelivery($staffId, $orderId);
    }

    public function completeDelivery(int $staffId, int $orderId, int $actualEmptyQty = -1): void
    {
        $this->assertStaffUser($staffId);

        if ($orderId <= 0) {
            throw new RuntimeException('Invalid order id.');
        }

        $this->deliveryService->completeDelivery($staffId, $orderId, $actualEmptyQty);
    }

    public function failDelivery(int $staffId, int $orderId, string $failureReason, ?string $failureNotes = null): void
    {
        $this->assertStaffUser($staffId);

        if ($orderId <= 0) {
            throw new RuntimeException('Invalid order id.');
        }

        $this->deliveryService->failDelivery($staffId, $orderId, $failureReason, $failureNotes);
    }

    public function recordCylinderReturn(int $staffId, int $orderId, int $returnedQty): array
    {
        $this->assertStaffUser($staffId);

        if ($orderId <= 0) {
            throw new RuntimeException('Invalid order id.');
        }

        return $this->deliveryService->recordCylinderReturn($staffId, $orderId, $returnedQty);
    }

    public function getAvailability(int $staffId): array
    {
        $staff = $this->assertStaffUser($staffId);

        return [
            'staff_id' => (int) $staff['id'],
            'availability' => (string) $staff['availability'],
        ];
    }

    public function toggleAvailability(int $staffId, ?string $requestedAvailability = null): array
    {
        $staff = $this->assertStaffUser($staffId);
        $current = (string) $staff['availability'];

        if ($requestedAvailability !== null && $requestedAvailability !== '') {
            if (!in_array($requestedAvailability, ['Available', 'Unavailable'], true)) {
                throw new RuntimeException('Invalid availability value. Allowed: Available, Unavailable.');
            }

            $next = $requestedAvailability;
        } else {
            $next = $current === 'Available' ? 'Unavailable' : 'Available';
        }

        $updated = $this->userModel->updateAvailability($staffId, $next);

        if (!$updated && $next !== $current) {
            throw new RuntimeException('Unable to update availability.');
        }

        return [
            'staff_id' => $staffId,
            'availability' => $next,
        ];
    }

    private function assertStaffUser(int $staffId): array
    {
        if ($staffId <= 0) {
            throw new RuntimeException('Invalid staff id.');
        }

        $staff = $this->userModel->findById($staffId);
        if (!$staff || (string) $staff['role'] !== 'staff') {
            throw new RuntimeException('Staff user not found.');
        }

        if ((string) $staff['status'] !== 'active') {
            throw new RuntimeException('Staff account is inactive.');
        }

        return $staff;
    }
}
