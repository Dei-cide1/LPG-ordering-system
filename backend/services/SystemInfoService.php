<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/SystemInfo.php';

class SystemInfoService
{
    private SystemInfo $systemInfoModel;

    public function __construct()
    {
        $this->systemInfoModel = new SystemInfo();
    }

    public function getApiMeta(): array
    {
        return $this->systemInfoModel->getApiMeta();
    }
}
