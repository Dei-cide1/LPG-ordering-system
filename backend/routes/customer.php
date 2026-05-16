<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../middleware/auth_jwt.php';
require_once __DIR__ . '/../middleware/role_check.php';
require_once __DIR__ . '/../middleware/validation.php';
require_once __DIR__ . '/../services/RewardService.php';
require_once __DIR__ . '/../services/SettingsService.php';

$action = $segments[1] ?? null;
if ($action === null) {
    error_response('Invalid customer route.', 404);
}

$authUser = require_auth();
enforce_roles((string) $authUser['role'], ['customer']);
$customerId = (int) $authUser['id'];
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');

switch ($action) {
    case 'settings':
        if ($method !== 'GET') {
            header('Allow: GET');
            error_response('Method not allowed.', 405);
        }

        try {
            $settingsService = new SettingsService();
            success_response(
                ['settings' => $settingsService->getPublicSettings()],
                'Customer settings retrieved successfully.'
            );
        } catch (RuntimeException $e) {
            error_response($e->getMessage(), 422);
        } catch (Throwable $e) {
            error_response('Unable to retrieve customer settings at the moment.', 500);
        }
        break;

    case 'rewards':
        $rewardService = new RewardService();
        $subAction = $segments[2] ?? null;

        switch ($method) {
            case 'GET':
                try {
                    if ($subAction === null || $subAction === '') {
                        $ledger = $rewardService->getRewardLedger($customerId);
                        success_response(['ledger' => $ledger], 'Reward ledger retrieved successfully.');
                    }

                    if ($subAction === 'history') {
                        $history = $rewardService->getRewardHistory($customerId);
                        success_response(['history' => $history], 'Reward history retrieved successfully.');
                    }

                    if ($subAction === 'progress') {
                        $progress = $rewardService->getRewardProgress($customerId);
                        success_response($progress, 'Reward progress retrieved successfully.');
                    }

                    if ($subAction === 'catalog') {
                        $catalog = $rewardService->getRewardCatalog($customerId);
                        success_response($catalog, 'Reward catalog retrieved successfully.');
                    }

                    error_response('Invalid rewards route.', 404);
                } catch (RuntimeException $e) {
                    error_response($e->getMessage(), 422);
                } catch (Throwable $e) {
                    error_response('Unable to retrieve rewards at the moment.', 500);
                }
                break;

            default:
                header('Allow: GET');
                error_response('Method not allowed.', 405);
        }
        break;

    default:
        error_response('Invalid customer route. Use canonical /products, /cart, /orders, /addresses, or /customer/rewards routes.', 404);
}
