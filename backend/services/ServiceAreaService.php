<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/ServiceArea.php';
require_once __DIR__ . '/LogService.php';

class ServiceAreaService
{
    private ServiceArea $serviceAreaModel;
    private LogService $logService;

    public function __construct()
    {
        $this->serviceAreaModel = new ServiceArea();
        $this->logService = new LogService();
    }

    public function getActiveAreas(): array
    {
        return $this->serviceAreaModel->getActiveAreas();
    }

    public function listAreas(): array
    {
        return $this->serviceAreaModel->getAll();
    }

    public function createArea(int $adminId, array $payload): array
    {
        $normalized = $this->normalizePayload($payload);
        $this->assertUniqueBarangayCity($normalized['barangay_name'], $normalized['city']);
        try {
            $areaId = $this->serviceAreaModel->create(
                $normalized['barangay_name'],
                $normalized['city'],
                $normalized['status']
            );
        } catch (PDOException $error) {
            if ((string) $error->getCode() === '23000') {
                throw new RuntimeException('That barangay and city combination already exists.');
            }

            throw $error;
        }

        $this->logService->logAdminAction(
            $adminId,
            'CREATE_SERVICE_AREA',
            sprintf('Admin created service area #%d.', $areaId)
        );

        return $this->serviceAreaModel->findById($areaId) ?? $normalized;
    }

    public function updateArea(int $adminId, int $areaId, array $payload): array
    {
        if ($areaId <= 0) {
            throw new RuntimeException('Invalid service area id.');
        }

        $existing = $this->serviceAreaModel->findById($areaId);
        if (!$existing) {
            throw new RuntimeException('Service area not found.');
        }

        $normalized = $this->normalizePayload($payload);
        $this->assertUniqueBarangayCity($normalized['barangay_name'], $normalized['city'], $areaId);
        try {
            $this->serviceAreaModel->update(
                $areaId,
                $normalized['barangay_name'],
                $normalized['city'],
                $normalized['status']
            );
        } catch (PDOException $error) {
            if ((string) $error->getCode() === '23000') {
                throw new RuntimeException('That barangay and city combination already exists.');
            }

            throw $error;
        }

        $this->logService->logAdminAction(
            $adminId,
            'UPDATE_SERVICE_AREA',
            sprintf('Admin updated service area #%d.', $areaId)
        );

        return $this->serviceAreaModel->findById($areaId) ?? $existing;
    }

    public function updateAreaStatus(int $adminId, int $areaId, string $status): array
    {
        if ($areaId <= 0) {
            throw new RuntimeException('Invalid service area id.');
        }

        $existing = $this->serviceAreaModel->findById($areaId);
        if (!$existing) {
            throw new RuntimeException('Service area not found.');
        }

        $normalizedStatus = $this->normalizeStatus($status);
        $this->serviceAreaModel->updateStatus($areaId, $normalizedStatus);

        $this->logService->logAdminAction(
            $adminId,
            'UPDATE_SERVICE_AREA_STATUS',
            sprintf('Admin updated service area #%d status to %s.', $areaId, $normalizedStatus)
        );

        return $this->serviceAreaModel->findById($areaId) ?? $existing;
    }

    private function normalizePayload(array $payload): array
    {
        $barangayName = $this->normalizeLocationPart((string) ($payload['barangay_name'] ?? ''));
        $city = $this->normalizeLocationPart((string) ($payload['city'] ?? ''));
        $status = $this->normalizeStatus((string) ($payload['status'] ?? 'active'));

        if ($barangayName === '') {
            throw new RuntimeException('Barangay name is required.');
        }

        if ($city === '') {
            throw new RuntimeException('City is required.');
        }

        return [
            'barangay_name' => $barangayName,
            'city' => $city,
            'status' => $status,
        ];
    }

    private function normalizeLocationPart(string $value): string
    {
        $normalized = preg_replace('/\s+/', ' ', trim($value));
        return $normalized === null ? '' : $normalized;
    }

    private function assertUniqueBarangayCity(string $barangayName, string $city, ?int $excludeId = null): void
    {
        $existing = $this->serviceAreaModel->findByBarangayAndCity($barangayName, $city, $excludeId);
        if ($existing !== null) {
            throw new RuntimeException('That barangay and city combination already exists.');
        }
    }

    private function normalizeStatus(string $status): string
    {
        $normalized = strtolower(trim($status));
        if (!in_array($normalized, ['active', 'inactive'], true)) {
            throw new RuntimeException('Invalid service area status.');
        }

        return $normalized;
    }
}
