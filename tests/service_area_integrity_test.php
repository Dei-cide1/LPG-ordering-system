<?php

declare(strict_types=1);

require_once __DIR__ . '/../backend/services/ServiceAreaService.php';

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

final class FakeServiceAreaModelForIntegrity extends ServiceArea
{
    public array $areas = [];
    public ?array $created = null;
    public ?array $updated = null;
    private int $nextId = 10;

    public function __construct()
    {
    }

    public function findById(int $id): ?array
    {
        foreach ($this->areas as $area) {
            if ((int) $area['id'] === $id) {
                return $area;
            }
        }

        return null;
    }

    public function findByBarangayAndCity(string $barangayName, string $city, ?int $excludeId = null): ?array
    {
        foreach ($this->areas as $area) {
            if (
                (string) $area['barangay_name'] === $barangayName
                && (string) $area['city'] === $city
                && ($excludeId === null || (int) $area['id'] !== $excludeId)
            ) {
                return $area;
            }
        }

        return null;
    }

    public function create(string $barangayName, string $city, string $status): int
    {
        $id = $this->nextId++;
        $this->created = [
            'id' => $id,
            'barangay_name' => $barangayName,
            'city' => $city,
            'status' => $status,
        ];
        $this->areas[] = $this->created;
        return $id;
    }

    public function update(int $id, string $barangayName, string $city, string $status): bool
    {
        foreach ($this->areas as $index => $area) {
            if ((int) $area['id'] === $id) {
                $this->areas[$index] = [
                    'id' => $id,
                    'barangay_name' => $barangayName,
                    'city' => $city,
                    'status' => $status,
                ];
                $this->updated = $this->areas[$index];
                return true;
            }
        }

        return false;
    }
}

final class FakeLogServiceForIntegrity extends LogService
{
    public function __construct()
    {
    }

    public function logAdminAction(int $adminId, string $action, string $description): int
    {
        return 1;
    }
}

function build_service_area_service(FakeServiceAreaModelForIntegrity $model): ServiceAreaService
{
    /** @var ServiceAreaService $service */
    $service = instantiate_without_constructor(ServiceAreaService::class);
    set_private_property($service, 'serviceAreaModel', $model);
    set_private_property($service, 'logService', new FakeLogServiceForIntegrity());
    return $service;
}

function test_service_area_create_rejects_duplicate_barangay_city(): void
{
    $model = new FakeServiceAreaModelForIntegrity();
    $model->areas = [
        ['id' => 1, 'barangay_name' => 'Dau', 'city' => 'Mabalacat', 'status' => 'active'],
    ];
    $service = build_service_area_service($model);

    expect_runtime_exception(
        static fn() => $service->createArea(1, [
            'barangay_name' => 'Dau',
            'city' => 'Mabalacat',
            'status' => 'active',
        ]),
        'already exists'
    );
}

function test_service_area_update_rejects_duplicate_barangay_city(): void
{
    $model = new FakeServiceAreaModelForIntegrity();
    $model->areas = [
        ['id' => 1, 'barangay_name' => 'Dau', 'city' => 'Mabalacat', 'status' => 'active'],
        ['id' => 2, 'barangay_name' => 'Dolores', 'city' => 'City of San Fernando', 'status' => 'active'],
    ];
    $service = build_service_area_service($model);

    expect_runtime_exception(
        static fn() => $service->updateArea(1, 2, [
            'barangay_name' => 'Dau',
            'city' => 'Mabalacat',
            'status' => 'active',
        ]),
        'already exists'
    );
}

function test_service_area_create_normalizes_spacing_before_save(): void
{
    $model = new FakeServiceAreaModelForIntegrity();
    $service = build_service_area_service($model);

    $area = $service->createArea(1, [
        'barangay_name' => '  San   Vicente  ',
        'city' => '  Apalit   Pampanga ',
        'status' => 'active',
    ]);

    assert_same('San Vicente', $area['barangay_name'], 'Barangay name should be whitespace-normalized.');
    assert_same('Apalit Pampanga', $area['city'], 'City should be whitespace-normalized.');
}

$tests = [
    'service_area_create_rejects_duplicate_barangay_city' => 'test_service_area_create_rejects_duplicate_barangay_city',
    'service_area_update_rejects_duplicate_barangay_city' => 'test_service_area_update_rejects_duplicate_barangay_city',
    'service_area_create_normalizes_spacing_before_save' => 'test_service_area_create_normalizes_spacing_before_save',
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

echo "All service area integrity tests passed.\n";
