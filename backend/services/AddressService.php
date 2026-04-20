<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../models/Address.php';
require_once __DIR__ . '/../models/ServiceArea.php';
require_once __DIR__ . '/../models/User.php';

class AddressService
{
    private PDO $db;
    private Address $addressModel;
    private ServiceArea $serviceAreaModel;
    private User $userModel;

    public function __construct()
    {
        $this->db = Database::getConnection();
        $this->addressModel = new Address();
        $this->serviceAreaModel = new ServiceArea();
        $this->userModel = new User();
    }

    public function listByCustomer(int $customerId): array
    {
        if ($customerId <= 0) {
            throw new RuntimeException('Invalid customer id.');
        }

        return $this->addressModel->getByCustomer($customerId);
    }

    public function create(int $customerId, array $data): array
    {
        $this->validateAddressPayload($data);
        $this->validateBarangay((int) $data['barangay_id']);

        $isDefaultRequested = !empty($data['is_default']);
        $hasDefault = $this->addressModel->hasDefaultByCustomer($customerId);
        $shouldSetDefault = $isDefaultRequested || !$hasDefault;

        $addressId = $this->addressModel->createAddress([
            'customer_id' => $customerId,
            'label' => $data['label'],
            'house_street' => $data['house_street'],
            'barangay_id' => (int) $data['barangay_id'],
            'city' => $data['city'],
            'recipient_name' => $this->resolveRecipientName($customerId),
            'contact_number' => $this->resolveRecipientPhone($customerId),
            'is_default' => $shouldSetDefault ? 1 : 0,
        ]);

        if ($shouldSetDefault) {
            $this->applyDefaultAddress($addressId);
        }

        $created = $this->addressModel->findById($addressId);
        if (!$created) {
            throw new RuntimeException('Unable to load created address.');
        }

        return $created;
    }

    public function update(int $customerId, int $addressId, array $data): array
    {
        if ($addressId <= 0) {
            throw new RuntimeException('Invalid address id.');
        }

        $existing = $this->addressModel->findById($addressId);
        if (!$existing || (int) $existing['customer_id'] !== $customerId) {
            throw new RuntimeException('Address not found.');
        }

        $this->validateAddressPayload($data);
        $this->validateBarangay((int) $data['barangay_id']);

        $updated = $this->addressModel->updateAddress($addressId, [
            'label' => $data['label'],
            'house_street' => $data['house_street'],
            'barangay_id' => (int) $data['barangay_id'],
            'city' => $data['city'],
            'recipient_name' => $this->resolveRecipientName($customerId),
            'contact_number' => $this->resolveRecipientPhone($customerId),
        ]);

        if (!$updated) {
            $refetched = $this->addressModel->findById($addressId);
            if (!$refetched) {
                throw new RuntimeException('Unable to update address.');
            }

            if (!empty($data['is_default'])) {
                $this->applyDefaultAddress($addressId);
                $refetched = $this->addressModel->findById($addressId) ?: $refetched;
            }

            return $refetched;
        }

        if (!empty($data['is_default'])) {
            $this->applyDefaultAddress($addressId);
        }

        $result = $this->addressModel->findById($addressId);
        if (!$result) {
            throw new RuntimeException('Unable to load updated address.');
        }

        return $result;
    }

    public function delete(int $customerId, int $addressId): void
    {
        if ($addressId <= 0) {
            throw new RuntimeException('Invalid address id.');
        }

        if ($this->addressModel->countByCustomer($customerId) <= 1) {
            throw new RuntimeException('Cannot delete the last remaining address.');
        }

        $existing = $this->addressModel->findById($addressId);
        if (!$existing || (int) $existing['customer_id'] !== $customerId) {
            throw new RuntimeException('Address not found.');
        }

        if ($this->addressModel->hasLinkedOrders($addressId)) {
            throw new RuntimeException('Cannot delete address because it is already used by existing orders.');
        }

        $wasDefault = !empty($existing['is_default']);

        try {
            $deleted = $this->addressModel->deleteAddress($addressId);
        } catch (PDOException $e) {
            if ((int) $e->getCode() === 23000) {
                throw new RuntimeException('Cannot delete address because it is already used by existing orders.');
            }

            throw $e;
        }

        if (!$deleted) {
            throw new RuntimeException('Unable to delete address.');
        }

        if ($wasDefault) {
            $remaining = $this->addressModel->getByCustomer($customerId);
            if ($remaining !== []) {
                $this->applyDefaultAddress((int) $remaining[0]['id']);
            }
        }
    }

    public function setDefault(int $customerId, int $addressId): void
    {
        if ($addressId <= 0) {
            throw new RuntimeException('Invalid address id.');
        }

        $existing = $this->addressModel->findById($addressId);
        if (!$existing || (int) $existing['customer_id'] !== $customerId) {
            throw new RuntimeException('Address not found.');
        }

        $updated = $this->applyDefaultAddress($addressId);
        if (!$updated) {
            throw new RuntimeException('Unable to set default address.');
        }
    }

    private function validateBarangay(int $barangayId): void
    {
        if ($barangayId <= 0 || !$this->serviceAreaModel->validateBarangay($barangayId)) {
            throw new RuntimeException('Invalid or inactive service barangay.');
        }
    }

    private function validateAddressPayload(array $data): void
    {
        $required = ['label', 'house_street', 'barangay_id', 'city'];
        foreach ($required as $field) {
            if (!array_key_exists($field, $data) || $data[$field] === '' || $data[$field] === null) {
                throw new RuntimeException('Missing address field: ' . $field);
            }
        }
    }

    private function applyDefaultAddress(int $addressId): bool
    {
        $ownsTransaction = !$this->db->inTransaction();
        if ($ownsTransaction) {
            $this->db->beginTransaction();
        }

        try {
            $owner = $this->addressModel->findOwnerForUpdate($addressId);
            if (!$owner) {
                if ($ownsTransaction && $this->db->inTransaction()) {
                    $this->db->rollBack();
                }

                return false;
            }

            $customerId = (int) $owner['customer_id'];
            $this->addressModel->clearDefaultByCustomer($customerId);
            $updated = $this->addressModel->markDefault($addressId);

            if ($ownsTransaction) {
                $this->db->commit();
            }

            return $updated;
        } catch (Throwable $e) {
            if ($ownsTransaction && $this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $e;
        }
    }

    private function resolveRecipientName(int $customerId): string
    {
        $user = $this->userModel->findById($customerId);
        if ($user === null) {
            throw new RuntimeException('Customer not found.');
        }

        return (string) ($user['name'] ?? '');
    }

    private function resolveRecipientPhone(int $customerId): ?string
    {
        $user = $this->userModel->findById($customerId);
        if ($user === null) {
            throw new RuntimeException('Customer not found.');
        }

        $phone = trim((string) ($user['contact_number'] ?? ''));
        return $phone !== '' ? $phone : null;
    }
}
