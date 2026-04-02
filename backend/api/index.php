<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../middleware/auth_jwt.php';
require_once __DIR__ . '/../middleware/role_check.php';
require_once __DIR__ . '/../services/SystemInfoService.php';

require_method('GET');
$authUser = require_auth_or_guest();
enforce_roles((string) $authUser['role'], ['guest']);

$systemInfoService = new SystemInfoService();
$meta = $systemInfoService->getApiMeta();

success_response($meta, 'API is available.');
