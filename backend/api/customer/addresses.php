<?php

declare(strict_types=1);

require_once __DIR__ . '/../../helpers/utils.php';
require_once __DIR__ . '/../../middleware/auth_jwt.php';
require_once __DIR__ . '/../../middleware/role_check.php';
require_once __DIR__ . '/../../middleware/validation.php';
require_once __DIR__ . '/../../services/AddressService.php';

$authUser = require_auth();
enforce_roles((string) $authUser['role'], ['customer']);

$customerId = (int) $authUser['id'];
$addressService = new AddressService();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');

switch ($method) {
    case 'GET':
        try {
            $addresses = $addressService->listByCustomer($customerId);
            success_response(['addresses' => $addresses], 'Addresses retrieved successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to retrieve addresses at the moment.', 500);
        }
        break;

    case 'POST':
        $payload = get_json_input();
        validate_required_fields($payload, ['label', 'house_street', 'barangay_id', 'city']);

        $payload['label'] = sanitize_string($payload['label']);
        $payload['house_street'] = sanitize_string($payload['house_street']);
        $payload['barangay_id'] = sanitize_int_input($payload['barangay_id']);
        $payload['city'] = sanitize_string($payload['city']);
        $payload['is_default'] = sanitize_bool_input($payload['is_default'] ?? false);

        if ($payload['barangay_id'] <= 0) {
            error_response('Invalid barangay id.', 422);
        }

        try {
            $address = $addressService->create($customerId, $payload);
            success_response(['address' => $address], 'Address created successfully.', 201);
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to create address at the moment.', 500);
        }
        break;

    case 'PUT':
        $payload = get_json_input();
        validate_required_fields($payload, ['address_id', 'label', 'house_street', 'barangay_id', 'city']);

        $addressId = sanitize_int_input($payload['address_id']);
        if ($addressId <= 0) {
            error_response('Invalid address id.', 422);
        }

        $payload['label'] = sanitize_string($payload['label']);
        $payload['house_street'] = sanitize_string($payload['house_street']);
        $payload['barangay_id'] = sanitize_int_input($payload['barangay_id']);
        $payload['city'] = sanitize_string($payload['city']);
        $payload['is_default'] = sanitize_bool_input($payload['is_default'] ?? false);

        if ($payload['barangay_id'] <= 0) {
            error_response('Invalid barangay id.', 422);
        }

        try {
            $address = $addressService->update($customerId, $addressId, $payload);
            success_response(['address' => $address], 'Address updated successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to update address at the moment.', 500);
        }
        break;

    case 'PATCH':
        $payload = get_json_input();
        validate_required_fields($payload, ['address_id']);

        $addressId = sanitize_int_input($payload['address_id']);
        if ($addressId <= 0) {
            error_response('Invalid address id.', 422);
        }

        try {
            $addressService->setDefault($customerId, $addressId);
            success_response([], 'Default address updated successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to update default address at the moment.', 500);
        }
        break;

    case 'DELETE':
        $payload = get_json_input();
        $addressCandidate = $payload['address_id'] ?? ($_GET['address_id'] ?? null);

        if ($addressCandidate === null) {
            error_response('Missing required fields.', 422, ['missing' => ['address_id']]);
        }

        $addressId = sanitize_int_input($addressCandidate);
        if ($addressId <= 0) {
            error_response('Invalid address id.', 422);
        }

        try {
            $addressService->delete($customerId, $addressId);
            success_response([], 'Address deleted successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to delete address at the moment.', 500);
        }
        break;

    default:
        header('Allow: GET, POST, PUT, PATCH, DELETE');
        error_response('Method not allowed.', 405);
}
