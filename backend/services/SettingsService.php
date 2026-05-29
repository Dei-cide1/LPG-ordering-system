<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/Setting.php';
require_once __DIR__ . '/../models/Product.php';

class SettingsService
{
    private const DEFINITIONS = [
        'delivery_fee' => [
            'public' => true,
        ],
        'opening_time' => [
            'public' => true,
        ],
        'closing_time' => [
            'public' => true,
        ],
        'contact_email' => [
            'public' => true,
        ],
        'contact_phone' => [
            'public' => true,
        ],
        'session_timeout_seconds' => [
            'public' => false,
        ],
        'reward_distribution_mode' => [
            'public' => false,
        ],
        'reward_fixed_product_id' => [
            'public' => false,
        ],
        'reward_enabled' => [
            'public' => true,
        ],
    ];

    private static ?array $cache = null;

    private Setting $settingModel;
    private Product $productModel;

    public function __construct(?Setting $settingModel = null, ?Product $productModel = null)
    {
        $this->settingModel = $settingModel ?? new Setting();
        $this->productModel = $productModel ?? new Product();
    }

    public static function clearRuntimeCache(): void
    {
        self::$cache = null;
    }

    public function get(string $key): mixed
    {
        $normalizedKey = trim($key);
        $this->assertSupportedKey($normalizedKey);

        $values = $this->loadAll();

        return $values[$normalizedKey];
    }

    public function getAll(): array
    {
        return $this->loadAll();
    }

    public function getPublicSettings(): array
    {
        $values = $this->loadAll();
        $public = [];

        foreach (self::DEFINITIONS as $key => $definition) {
            if (!empty($definition['public'])) {
                $public[$key] = $values[$key];
            }
        }

        return $public;
    }

    public function getDeliveryFee(): float
    {
        return (float) $this->get('delivery_fee');
    }

    public function getSessionTimeoutSeconds(): int
    {
        return (int) $this->get('session_timeout_seconds');
    }

    public function getOperatingHours(): array
    {
        return [
            'opening_time' => (string) $this->get('opening_time'),
            'closing_time' => (string) $this->get('closing_time'),
        ];
    }

    public function getRewardDistributionMode(): string
    {
        return (string) $this->get('reward_distribution_mode');
    }

    public function getRewardFixedProductId(): ?int
    {
        return $this->get('reward_fixed_product_id');
    }

    public function assertCheckoutAllowedForSchedule(string $deliveryDate, ?DateTimeImmutable $now = null): void
    {
        $current = $now ?? new DateTimeImmutable('now');
        $todayStr = $current->format('Y-m-d');
        $requestedDateTrimmed = trim($deliveryDate);

        $requestedDate = DateTimeImmutable::createFromFormat('!Y-m-d', $requestedDateTrimmed);
        if (!$requestedDate) {
            throw new RuntimeException('Invalid delivery date for checkout.');
        }

        if ($requestedDateTrimmed === $todayStr) {
            $hours = $this->getOperatingHours();
            $opening = $this->buildTodayTime($current, $hours['opening_time']);
            $closing = $this->buildTodayTime($current, $hours['closing_time']);

            if ($current < $opening || $current > $closing) {
                throw new RuntimeException('We are currently closed. Checkout is only allowed during operating hours.');
            }
        }
    }

    public function set(string $key, mixed $value): mixed
    {
        $updated = $this->setMany([$key => $value]);
        return $updated[$key];
    }

    public function setMany(array $valuesByKey): array
    {
        if ($valuesByKey === []) {
            throw new InvalidArgumentException('Settings payload cannot be empty.');
        }

        $normalized = [];
        $storage = [];

        foreach ($valuesByKey as $key => $value) {
            $normalizedKey = trim((string) $key);
            $this->assertSupportedKey($normalizedKey);

            $normalizedValue = $this->normalizeValue($normalizedKey, $value);
            $normalized[$normalizedKey] = $normalizedValue;
            $storage[$normalizedKey] = $this->serializeValue($normalizedKey, $normalizedValue);
        }

        $this->assertTimeWindowOrder($normalized + $this->loadAll());

        // Guard: reward_fixed_product_id must point to a product flagged is_reward=1
        if (array_key_exists('reward_fixed_product_id', $normalized) && $normalized['reward_fixed_product_id'] !== null) {
            $this->assertRewardProductIsRewardable((int) $normalized['reward_fixed_product_id']);
        }

        $this->settingModel->upsertMany($storage);
        self::clearRuntimeCache();

        return $this->getAll();
    }

    private function loadAll(): array
    {
        if (self::$cache !== null) {
            return self::$cache;
        }

        $rows = $this->settingModel->getAll();
        $raw = [];
        foreach ($rows as $row) {
            $key = (string) ($row['key'] ?? '');
            if ($key === '' || !array_key_exists($key, self::DEFINITIONS)) {
                continue;
            }

            $raw[$key] = $row['value'] ?? null;
        }

        $normalized = [];
        $missingKeys = [];

        foreach (array_keys(self::DEFINITIONS) as $key) {
            if (!array_key_exists($key, $raw)) {
                $missingKeys[] = $key;
                continue;
            }

            $normalized[$key] = $this->normalizeValue($key, $raw[$key]);
        }

        if ($missingKeys !== []) {
            throw new RuntimeException('Missing required settings: ' . implode(', ', $missingKeys) . '.');
        }

        $this->assertTimeWindowOrder($normalized);
        self::$cache = $normalized;

        return self::$cache;
    }

    private function assertSupportedKey(string $key): void
    {
        if (!array_key_exists($key, self::DEFINITIONS)) {
            throw new InvalidArgumentException('Unsupported setting key: ' . $key . '.');
        }
    }

    private function normalizeValue(string $key, mixed $value): mixed
    {
        return match ($key) {
            'delivery_fee' => $this->normalizeDeliveryFee($value),
            'opening_time', 'closing_time' => $this->normalizeTime($key, $value),
            'contact_email' => $this->normalizeContactEmail($value),
            'contact_phone' => $this->normalizeContactPhone($value),
            'session_timeout_seconds' => $this->normalizeSessionTimeout($value),
            'reward_distribution_mode' => $this->normalizeRewardMode($value),
            'reward_fixed_product_id'  => $this->normalizeRewardFixedProductId($value),
            'reward_enabled'           => $this->normalizeRewardEnabled($value),
            default => throw new InvalidArgumentException('Unsupported setting key: ' . $key . '.'),
        };
    }

    private function serializeValue(string $key, mixed $value): string
    {
        return match ($key) {
            'delivery_fee'            => number_format((float) $value, 2, '.', ''),
            'session_timeout_seconds' => (string) ((int) $value),
            'reward_fixed_product_id' => $value === null ? '' : (string) ((int) $value),
            'reward_enabled'          => $value ? '1' : '0',
            default                   => (string) $value,
        };
    }

    private function normalizeDeliveryFee(mixed $value): float
    {
        if (!is_numeric($value)) {
            throw new InvalidArgumentException('Delivery fee must be numeric.');
        }

        $fee = round((float) $value, 2);
        if ($fee < 0) {
            throw new InvalidArgumentException('Delivery fee cannot be negative.');
        }

        return $fee;
    }

    private function normalizeTime(string $key, mixed $value): string
    {
        $time = trim((string) $value);
        if (preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $time) !== 1) {
            throw new InvalidArgumentException($this->labelForKey($key) . ' must use HH:MM (24-hour format).');
        }

        return $time;
    }

    private function normalizeContactEmail(mixed $value): string
    {
        $email = trim((string) $value);
        if ($email === '' || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            throw new InvalidArgumentException('Contact email must be a valid email address.');
        }

        return $email;
    }

    private function normalizeContactPhone(mixed $value): string
    {
        $phone = trim((string) $value);
        if ($phone === '') {
            throw new InvalidArgumentException('Contact phone is required.');
        }

        if (preg_match('/^[0-9+\-\s()]{7,25}$/', $phone) !== 1) {
            throw new InvalidArgumentException('Contact phone format is invalid.');
        }

        return $phone;
    }

    private function normalizeSessionTimeout(mixed $value): int
    {
        if (filter_var($value, FILTER_VALIDATE_INT) === false) {
            throw new InvalidArgumentException('Session timeout must be an integer number of seconds.');
        }

        $timeout = (int) $value;
        if ($timeout < 300) {
            throw new InvalidArgumentException('Session timeout must be at least 300 seconds.');
        }

        return $timeout;
    }

    private function normalizeRewardEnabled(mixed $value): bool
    {
        if (is_bool($value)) {
            return $value;
        }

        return in_array((string) $value, ['1', 'true', 'yes', 'on'], true);
    }

    private function normalizeRewardMode(mixed $value): string
    {
        $normalized = strtolower(trim((string) $value));
        if (!in_array($normalized, ['random', 'fixed'], true)) {
            throw new InvalidArgumentException('Reward distribution mode must be "random" or "fixed".');
        }

        return $normalized;
    }

    private function normalizeRewardFixedProductId(mixed $value): ?int
    {
        if ($value === null || $value === '' || $value === '0' || $value === 0) {
            return null;
        }

        $id = filter_var($value, FILTER_VALIDATE_INT);
        if ($id === false || $id <= 0) {
            return null;
        }

        return $id;
    }

    /**
     * Asserts that the product designated as the fixed reward has is_reward = 1.
     * Throws InvalidArgumentException if it doesn't exist or is not a reward product.
     */
    private function assertRewardProductIsRewardable(int $productId): void
    {
        $product = $this->productModel->findById($productId);
        if ($product === null) {
            throw new InvalidArgumentException('The selected reward product does not exist.');
        }
        if (empty($product['is_reward'])) {
            throw new InvalidArgumentException(
                'Product "' . ($product['name'] ?? $productId) . '" is not marked as a reward item (is_reward = 0). ' .
                'Only products with is_reward = 1 can be set as the fixed reward.'
            );
        }
    }

    private function assertTimeWindowOrder(array $values): void
    {
        $opening = $values['opening_time'] ?? null;
        $closing = $values['closing_time'] ?? null;

        if (!is_string($opening) || !is_string($closing)) {
            return;
        }

        if ($opening >= $closing) {
            throw new InvalidArgumentException('Closing time must be later than opening time.');
        }
    }

    private function buildTodayTime(DateTimeImmutable $current, string $time): DateTimeImmutable
    {
        [$hours, $minutes] = array_map('intval', explode(':', $time));
        return $current->setTime($hours, $minutes, 0);
    }

    private function labelForKey(string $key): string
    {
        return match ($key) {
            'opening_time' => 'Opening time',
            'closing_time' => 'Closing time',
            default => ucfirst(str_replace('_', ' ', $key)),
        };
    }
}
