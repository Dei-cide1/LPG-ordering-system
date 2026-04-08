<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/Address.php';
require_once __DIR__ . '/../models/ServiceArea.php';

class AddressService
{
    private Address $addressModel;
    private ServiceArea $serviceAreaModel;

    public function __construct()
    {
        $this->addressModel = new Address();
        $this->serviceAreaModel = new ServiceArea();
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
            'is_default' => $shouldSetDefault ? 1 : 0,
        ]);

        if ($shouldSetDefault) {
            $this->addressModel->setDefault($addressId);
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
        ]);

        if (!$updated) {
            $refetched = $this->addressModel->findById($addressId);
            if (!$refetched) {
                throw new RuntimeException('Unable to update address.');
            }

            if (!empty($data['is_default'])) {
                $this->addressModel->setDefault($addressId);
                $refetched = $this->addressModel->findById($addressId) ?: $refetched;
            }

            return $refetched;
        }

        if (!empty($data['is_default'])) {
            $this->addressModel->setDefault($addressId);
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
                $this->addressModel->setDefault((int) $remaining[0]['id']);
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

        $updated = $this->addressModel->setDefault($addressId);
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
}
