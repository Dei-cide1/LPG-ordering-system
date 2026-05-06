<?php

declare(strict_types=1);

interface ProductImageStorageInterface
{
    public function store(int $productId, array $file, ?string $previousImageUrl = null): string;
}
