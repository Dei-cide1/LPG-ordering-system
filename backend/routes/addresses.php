<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../middleware/auth_jwt.php';
require_once __DIR__ . '/../middleware/validation.php';
require_once __DIR__ . '/../services/AddressService.php';

$authUser = require_auth(['customer']);
$customerId = (int) $authUser['id'];
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');
$addressService = new AddressService();
$addressIdSegment = $segments[1] ?? null;
$subAction = $segments[2] ?? null;

switch ($method) {
    case 'GET':
        if ($addressIdSegment !== null || $subAction !== null) {
            error_response('Invalid addresses route.', 404);
        }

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
        if ($addressIdSegment !== null || $subAction !== null) {
            error_response('Invalid addresses route.', 404);
        }

        $payload = get_json_input();
        validate_required_fields($payload, ['label', 'house_street', 'barangay_id', 'recipient_name', 'contact_number']);

        $payload['label'] = sanitize_string($payload['label']);
        $payload['recipient_name'] = sanitize_string($payload['recipient_name']);
        $payload['contact_number'] = sanitize_string($payload['contact_number']);
        $payload['house_street'] = sanitize_string($payload['house_street']);
        $payload['barangay_id'] = sanitize_int_input($payload['barangay_id']);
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
        if ($addressIdSegment === null || $addressIdSegment === '' || $subAction !== null) {
            error_response('Invalid addresses route.', 404);
        }

        $addressId = sanitize_int_input($addressIdSegment);
        if ($addressId <= 0) {
            error_response('Invalid address id.', 422);
        }

        $payload = get_json_input();
        validate_required_fields($payload, ['label', 'house_street', 'barangay_id', 'recipient_name', 'contact_number']);

        $payload['label'] = sanitize_string($payload['label']);
        $payload['recipient_name'] = sanitize_string($payload['recipient_name']);
        $payload['contact_number'] = sanitize_string($payload['contact_number']);
        $payload['house_street'] = sanitize_string($payload['house_street']);
        $payload['barangay_id'] = sanitize_int_input($payload['barangay_id']);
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
        if ($addressIdSegment === null || $addressIdSegment === '' || $subAction !== 'default') {
            error_response('Invalid addresses route.', 404);
        }

        $addressId = sanitize_int_input($addressIdSegment);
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
        if ($addressIdSegment === null || $addressIdSegment === '' || $subAction !== null) {
            error_response('Invalid addresses route.', 404);
        }

        $addressId = sanitize_int_input($addressIdSegment);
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
