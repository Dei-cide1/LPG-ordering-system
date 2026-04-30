<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../middleware/auth_jwt.php';
require_once __DIR__ . '/../middleware/validation.php';
require_once __DIR__ . '/../services/UserService.php';

$authUser = require_auth(['customer', 'staff', 'admin']);
$userId = (int) $authUser['id'];
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');
$userService = new UserService();
$subAction = $segments[1] ?? null;

switch ($method) {
    case 'GET':
        if ($subAction !== null && $subAction !== '') {
            error_response('Invalid profile route.', 404);
        }

        try {
            $profile = $userService->getProfile($userId);
            success_response($profile, 'Profile retrieved successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to retrieve profile at the moment.', 500);
        }
        break;

    case 'PUT':
        $payload = get_json_input();

        if ($subAction === 'password') {
            validate_required_fields($payload, ['current_password', 'new_password']);

            try {
                $userService->changePassword(
                    $userId,
                    (string) $payload['current_password'],
                    (string) $payload['new_password']
                );
                success_response([], 'Password changed successfully. Please log in again.');
            } catch (RuntimeException $e) {
                error_response($e->getMessage(), 422);
            } catch (Throwable $e) {
                error_response('Unable to change password at the moment.', 500);
            }
            break;
        }

        if ($subAction !== null && $subAction !== '') {
            error_response('Invalid profile route.', 404);
        }

        $name = sanitize_nullable_string($payload['name'] ?? null);
        $firstName = sanitize_nullable_string($payload['first_name'] ?? null);
        $middleName = sanitize_nullable_string($payload['middle_name'] ?? null);
        $lastName = sanitize_nullable_string($payload['last_name'] ?? null);
        if (($name === null || $name === '') && (($firstName === null || $firstName === '') || ($lastName === null || $lastName === ''))) {
            error_response('Name is required.', 422);
        }

        try {
            $profile = $userService->updateProfile($userId, [
                'name' => $name,
                'first_name' => $firstName,
                'middle_name' => $middleName,
                'last_name' => $lastName,
                'contact_number' => sanitize_nullable_string($payload['contact_number'] ?? null),
            ]);
            success_response($profile, 'Profile updated successfully.');
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to update profile at the moment.', 500);
        }
        break;

    default:
        header('Allow: GET, PUT');
        error_response('Method not allowed.', 405);
}
