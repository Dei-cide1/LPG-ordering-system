<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/utils.php';
require_once __DIR__ . '/../services/SystemInfoService.php';

require_method('GET');

$systemInfoService = new SystemInfoService();
$meta = $systemInfoService->getApiMeta();

success_response($meta, 'API is available.');
