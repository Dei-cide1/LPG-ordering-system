<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/CloudinaryProductImageStorage.php';
require_once __DIR__ . '/ProductImageStorageInterface.php';

class ProductImageStorageFactory
{
    public function create(): ProductImageStorageInterface
    {
        load_env_file(null, true);

        $driver = strtolower(trim(env_value('MEDIA_STORAGE_DRIVER', '')));
        if ($driver !== '' && $driver !== 'cloudinary') {
            throw new RuntimeException('MEDIA_STORAGE_DRIVER must be set to cloudinary for product image uploads.');
        }

        return new CloudinaryProductImageStorage();
    }
}
