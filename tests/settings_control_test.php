<?php

declare(strict_types=1);

require_once __DIR__ . '/../backend/services/SettingsService.php';
require_once __DIR__ . '/../backend/services/OrderService.php';
require_once __DIR__ . '/../backend/services/ProductService.php';
require_once __DIR__ . '/../backend/services/RewardService.php';
require_once __DIR__ . '/../backend/services/DeliveryScheduleService.php';
require_once __DIR__ . '/../backend/services/LogService.php';
require_once __DIR__ . '/../backend/services/TransactionService.php';
require_once __DIR__ . '/../backend/models/Address.php';
require_once __DIR__ . '/../backend/models/CartItem.php';
require_once __DIR__ . '/../backend/models/Order.php';
require_once __DIR__ . '/../backend/models/OrderItem.php';
require_once __DIR__ . '/../backend/models/ServiceArea.php';

function set_private_property(object $object, string $property, mixed $value): void
{
    $reflection = new ReflectionObject($object);
    while (!$reflection->hasProperty($property)) {
        $reflection = $reflection->getParentClass();
        if (!$reflection) {
            throw new RuntimeException('Property not found: ' . $property);
        }
    }

    $prop = $reflection->getProperty($property);
    $prop->setAccessible(true);
    $prop->setValue($object, $value);
}

function instantiate_without_constructor(string $className): object
{
    $reflection = new ReflectionClass($className);
    return $reflection->newInstanceWithoutConstructor();
}

function assert_true(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

function assert_same(mixed $expected, mixed $actual, string $message): void
{
    if ($expected !== $actual) {
        throw new RuntimeException($message . ' Expected: ' . var_export($expected, true) . ' Actual: ' . var_export($actual, true));
    }
}

function expect_runtime_exception(callable $callback, string $expectedMessageFragment): void
{
    try {
        $callback();
    } catch (Throwable $e) {
        assert_true(
            stripos($e->getMessage(), $expectedMessageFragment) !== false,
            'Unexpected exception message: ' . $e->getMessage()
        );
        return;
    }

    throw new RuntimeException('Expected exception containing: ' . $expectedMessageFragment);
}

final class FakeSettingModel extends Setting
{
    public array $rows;
    public array $writes = [];

    public function __construct(array $rows = [])
    {
        $this->rows = $rows;
    }

    public function getAll(): array
    {
        return array_map(
            static fn(string $key, string $value): array => [
                'key' => $key,
                'value' => $value,
                'updated_at' => '2026-04-24 00:00:00',
            ],
            array_keys($this->rows),
            array_values($this->rows)
        );
    }

    public function upsertMany(array $valuesByKey): void
    {
        foreach ($valuesByKey as $key => $value) {
            $this->rows[(string) $key] = (string) $value;
            $this->writes[(string) $key] = (string) $value;
        }
    }
}

final class FakeOrderAddressModel extends Address
{
    public function __construct()
    {
    }

    public function findCheckoutSnapshotById(int $addressId): ?array
    {
        return [
            'customer_id' => 1,
            'barangay_id' => 1,
            'recipient_name' => 'Test Customer',
            'contact_number' => '09123456789',
            'house_street' => '123 Main',
            'barangay_name' => 'Barangay 1',
            'city' => 'City',
        ];
    }
}

final class FakeCartItemModelForSettings extends CartItem
{
    public function __construct()
    {
    }
}

final class FakeOrderServiceAreaModel extends ServiceArea
{
    public function __construct()
    {
    }

    public function validateBarangay(int $barangayId): bool
    {
        return true;
    }
}

final class FakeOrderModelForSettings extends Order
{
    public ?array $createdPayload = null;

    public function __construct()
    {
    }

    public function create(array $data): int
    {
        $this->createdPayload = $data;
        return 99;
    }

    public function findById(int $id): ?array
    {
        return [
            'id' => $id,
            'order_number' => 'ORD-20260424-0099',
            'customer_id' => 1,
            'delivery_date' => '2026-04-24',
            'time_slot' => 'MORNING',
        ];
    }
}

final class FakeOrderItemModelForSettings extends OrderItem
{
    public array $inserted = [];

    public function __construct()
    {
    }

    public function insertItems(int $orderId, array $items): void
    {
        $this->inserted[] = ['order_id' => $orderId, 'items' => $items];
    }

    public function sumExchangeQuantityByOrder(int $orderId): int
    {
        return 0;
    }
}

final class FakeProductServiceForSettings extends ProductService
{
    public function __construct()
    {
    }

    public function prepareOrderItems(array $items): array
    {
        return [[
            'product_id' => 1,
            'quantity' => 1,
            'purchase_type' => 'PURCHASE',
            'return_empty' => false,
            'unit_price' => 920.0,
            'subtotal' => 920.0,
        ]];
    }

    public function reserveStockForItems(array $items): void
    {
    }
}

final class FakeRewardServiceForSettings extends RewardService
{
    public function __construct()
    {
    }

    public function prepareCheckoutRewardItems(int $customerId, bool $redeemRewards, bool $allowEmptyBalance = true): array
    {
        return [];
    }

    public function consumeCheckoutRewardItems(int $customerId, array $preparedRewardItems): void
    {
    }

    public function countCompletedOrders(int $customerId): int
    {
        return 0;
    }

    public function isRewardMilestoneReached(int $completedOrders): bool
    {
        return false;
    }
}

final class FakeTransactionServiceForSettings extends TransactionService
{
    public ?float $amount = null;

    public function __construct()
    {
    }

    public function createCodTransactionRecord(int $orderId, float $amount): int
    {
        $this->amount = $amount;
        return 1;
    }
}

final class FakeLogServiceForSettings extends LogService
{
    public function __construct()
    {
    }

    public function logOrderStatusChange(int $userId, int $orderId, string $fromStatus, string $toStatus): int
    {
        return 1;
    }
}

final class FakeScheduleServiceForSettings extends DeliveryScheduleService
{
    public function normalizeCheckoutSchedule(?string $deliveryDate, string $timeSlot): array
    {
        return [
            'delivery_date' => '2026-04-24',
            'time_slot' => 'MORNING',
        ];
    }
}

final class FakeCheckoutSettingsService extends SettingsService
{
    private float $deliveryFee;
    private bool $shouldReject;

    public function __construct(float $deliveryFee, bool $shouldReject = false)
    {
        $this->deliveryFee = $deliveryFee;
        $this->shouldReject = $shouldReject;
    }

    public function getDeliveryFee(): float
    {
        return $this->deliveryFee;
    }

    public function assertCheckoutAllowedForSchedule(string $deliveryDate, ?DateTimeImmutable $now = null): void
    {
        if ($this->shouldReject) {
            throw new RuntimeException('Checkout is only allowed during operating hours.');
        }
    }
}

function test_settings_service_normalizes_values(): void
{
    SettingsService::clearRuntimeCache();

    $service = new SettingsService(new FakeSettingModel([
        'delivery_fee' => '45',
        'opening_time' => '08:00',
        'closing_time' => '20:00',
        'contact_email' => 'support@ajtrading.com',
        'contact_phone' => '09123456789',
        'session_timeout_seconds' => '3600',
        'reward_distribution_mode' => 'random',
        'reward_fixed_product_id' => '',
        'reward_enabled' => '1',
    ]));

    $settings = $service->getAll();

    assert_same(45.0, $settings['delivery_fee'], 'Delivery fee should normalize to float.');
    assert_same('08:00', $settings['opening_time'], 'Opening time should stay normalized.');
    assert_same(3600, $settings['session_timeout_seconds'], 'Session timeout should normalize to int.');
}

function test_settings_service_rejects_invalid_values(): void
{
    SettingsService::clearRuntimeCache();
    $model = new FakeSettingModel([
        'delivery_fee' => '0.00',
        'opening_time' => '08:00',
        'closing_time' => '20:00',
        'contact_email' => 'support@ajtrading.com',
        'contact_phone' => '09123456789',
        'session_timeout_seconds' => '86400',
        'reward_distribution_mode' => 'random',
        'reward_fixed_product_id' => '',
        'reward_enabled' => '1',
    ]);
    $service = new SettingsService($model);

    expect_runtime_exception(
        static fn() => $service->setMany(['opening_time' => '8am']),
        'HH:MM'
    );

    expect_runtime_exception(
        static fn() => $service->setMany(['delivery_fee' => '-1']),
        'cannot be negative'
    );

    expect_runtime_exception(
        static fn() => $service->setMany(['session_timeout_seconds' => 299]),
        'at least 300'
    );
}

function test_operating_hours_guard_rejects_outside_window(): void
{
    SettingsService::clearRuntimeCache();

    $service = new SettingsService(new FakeSettingModel([
        'delivery_fee' => '0.00',
        'opening_time' => '08:00',
        'closing_time' => '20:00',
        'contact_email' => 'support@ajtrading.com',
        'contact_phone' => '09123456789',
        'session_timeout_seconds' => '86400',
        'reward_distribution_mode' => 'random',
        'reward_fixed_product_id' => '',
        'reward_enabled' => '1',
    ]));

    expect_runtime_exception(
        static fn() => $service->assertCheckoutAllowedForSchedule('2026-04-24', new DateTimeImmutable('2026-04-24 07:59:00')),
        'operating hours'
    );
}

function test_operating_hours_guard_allows_future_schedule_when_closed(): void
{
    SettingsService::clearRuntimeCache();

    $service = new SettingsService(new FakeSettingModel([
        'delivery_fee' => '0.00',
        'opening_time' => '08:00',
        'closing_time' => '20:00',
        'contact_email' => 'support@ajtrading.com',
        'contact_phone' => '09123456789',
        'session_timeout_seconds' => '86400',
        'reward_distribution_mode' => 'random',
        'reward_fixed_product_id' => '',
        'reward_enabled' => '1',
    ]));

    $service->assertCheckoutAllowedForSchedule('2026-04-25', new DateTimeImmutable('2026-04-24 22:00:00'));
    assert_true(true, 'Future schedule should be allowed even when current time is closed.');
}

function test_order_total_uses_delivery_fee_setting(): void
{
    $pdo = new PDO('sqlite::memory:');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $orderModel = new FakeOrderModelForSettings();
    $transactionService = new FakeTransactionServiceForSettings();
    $service = instantiate_without_constructor(OrderService::class);

    set_private_property($service, 'db', $pdo);
    set_private_property($service, 'addressModel', new FakeOrderAddressModel());
    set_private_property($service, 'cartItemModel', new FakeCartItemModelForSettings());
    set_private_property($service, 'orderModel', $orderModel);
    set_private_property($service, 'orderItemModel', new FakeOrderItemModelForSettings());
    set_private_property($service, 'serviceAreaModel', new FakeOrderServiceAreaModel());
    set_private_property($service, 'logService', new FakeLogServiceForSettings());
    set_private_property($service, 'deliveryScheduleService', new FakeScheduleServiceForSettings());
    set_private_property($service, 'productService', new FakeProductServiceForSettings());
    set_private_property($service, 'rewardService', new FakeRewardServiceForSettings());
    set_private_property($service, 'settingsService', new FakeCheckoutSettingsService(55.0));
    set_private_property($service, 'transactionService', $transactionService);

    $result = $service->createBuyNowOrder(1, 1, '2026-04-24', 'MORNING', 1, 1, 'PURCHASE');

    assert_same(975.0, (float) $result['total_amount'], 'Checkout total should include delivery fee.');
    assert_same(55.0, (float) $result['delivery_fee'], 'Response should expose applied delivery fee.');
    assert_same(975.0, (float) $transactionService->amount, 'COD transaction amount should include delivery fee.');
    assert_same(975.0, (float) ($orderModel->createdPayload['total_amount'] ?? 0), 'Stored order total should include delivery fee.');
}

$tests = [
    'settings_service_normalizes_values' => 'test_settings_service_normalizes_values',
    'settings_service_rejects_invalid_values' => 'test_settings_service_rejects_invalid_values',
    'operating_hours_guard_rejects_outside_window' => 'test_operating_hours_guard_rejects_outside_window',
    'operating_hours_guard_allows_future_schedule_when_closed' => 'test_operating_hours_guard_allows_future_schedule_when_closed',
    'order_total_uses_delivery_fee_setting' => 'test_order_total_uses_delivery_fee_setting',
];

$failures = [];
foreach ($tests as $name => $test) {
    try {
        $test();
        echo "[PASS] {$name}\n";
    } catch (Throwable $e) {
        $failures[] = $name . ': ' . $e->getMessage();
        echo "[FAIL] {$name}: {$e->getMessage()}\n";
    }
}

if ($failures !== []) {
    exit(1);
}

echo "All settings control tests passed.\n";
