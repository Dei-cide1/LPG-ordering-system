<?php

declare(strict_types=1);

class SystemInfo
{
    public function getApiMeta(): array
    {
        return [
            'name' => 'AJ Trading API',
            'version' => 'v1',
            'status' => 'running',
        ];
    }
}
