<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/ServiceArea.php';

class ServiceAreaService
{
    private ServiceArea $serviceAreaModel;

    public function __construct()
    {
        $this->serviceAreaModel = new ServiceArea();
    }

    public function getActiveAreas(): array
    {
        return $this->serviceAreaModel->getActiveAreas();
    }
}
