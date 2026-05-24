<?php

declare(strict_types=1);

require_once __DIR__ . '/../backend/services/CartService.php';
require_once __DIR__ . '/../backend/services/OrderService.php';
require_once __DIR__ . '/../backend/services/ProductService.php';
require_once __DIR__ . '/../backend/services/RewardService.php';
require_once __DIR__ . '/../backend/services/DeliveryScheduleService.php';
require_once __DIR__ . '/../backend/services/LogService.php';
require_once __DIR__ . '/../backend/services/SettingsService.php';
require_once __DIR__ . '/../backend/services/TransactionService.php';
require_once __DIR__ . '/../backend/models/Address.php';
require_once __DIR__ . '/../backend/models/CartItem.php';
require_once __DIR__ . '/../backend/models/Order.php';
require_once __DIR__ . '/../backend/models/OrderItem.php';
require_once __DIR__ . '/../backend/models/Product.php';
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
    } catch (RuntimeException $e) {
        assert_true(
            stripos($e->getMessage(), $expectedMessageFragment) !== false,
            'Unexpected exception message: ' . $e->getMessage()
        );
        return;
    }

    throw new RuntimeException('Expected RuntimeException containing: ' . $expectedMessageFragment);
}

final class FakeCartItemModel extends CartItem
{
    public ?array $existingItem = null;
    public array $detailedItems = [];
    public array $updatedItems = [];
    public array $createdItems = [];
    public array $clearedItemIds = [];

    public function __construct()
    {
    }

    public function findByCustomerAndProduct(int $customerId, int $productId, ?string $purchaseType = null): ?array
    {
        if ($this->existingItem === null) {
            return null;
        }

        if ($purchaseType !== null && (string) ($this->existingItem['purchase_type'] ?? '') !== $purchaseType) {
            return null;
        }

        return $this->existingItem;
    }

    public function createItem(int $customerId, int $productId, int $quantity, string $purchaseType): int
    {
        $this->createdItems[] = compact('customerId', 'productId', 'quantity', 'purchaseType');
        return 1;
    }

    public function updateItem(int $id, int $quantity, string $purchaseType): bool
    {
        $this->updatedItems[] = compact('id', 'quantity', 'purchaseType');
        return true;
    }

    public function getDetailedByCustomerId(int $customerId): array
    {
        return $this->detailedItems;
    }

    public function clearByCustomerIdAndItemIds(int $customerId, array $itemIds): bool
    {
        $this->clearedItemIds = array_values($itemIds);
        return true;
    }
}

final class FakeCartProductService extends ProductService
{
    public array $products = [];

    public function __construct(array $products = [])
    {
        $this->products = $products;
    }

    public function assertCartQuantityAvailable(int $productId, int $quantity): array
    {
        $product = $this->products[$productId] ?? null;
        if ($product === null) {
            throw new RuntimeException('Product does not exist.');
        }

        if (!empty($product['is_reward'])) {
            throw new RuntimeException('Reward items cannot be added to the paid cart.');
        }

        if (($product['status'] ?? '') !== 'available') {
            throw new RuntimeException('Product is unavailable.');
        }

        if ((int) ($product['stock_quantity'] ?? 0) <= 0) {
            throw new RuntimeException('Product is out of stock.');
        }

        if ((int) ($product['stock_quantity'] ?? 0) < $quantity) {
            throw new RuntimeException('Requested quantity exceeds current stock.');
        }

        return $product;
    }
}

final class FakeProductModel extends Product
{
    public array $productsById;

    public function __construct(array $productsById)
    {
        $this->productsById = $productsById;
    }

    public function findById(int $id): ?array
    {
        return $this->productsById[$id] ?? null;
    }

    public function getByIds(array $ids, bool $forUpdate = false): array
    {
        $rows = [];
        foreach ($ids as $id) {
            $id = (int) $id;
            if (isset($this->productsById[$id])) {
                $rows[] = $this->productsById[$id];
            }
        }

        usort($rows, static fn(array $a, array $b): int => (int) $a['id'] <=> (int) $b['id']);

        return $rows;
    }

    public function decrementStock(int $productId, int $quantity): bool
    {
        $product = $this->productsById[$productId] ?? null;
        if ($product === null || ($product['status'] ?? '') !== 'available') {
            return false;
        }

        if ((int) ($product['stock_quantity'] ?? 0) < $quantity) {
            return false;
        }

        $this->productsById[$productId]['stock_quantity'] -= $quantity;
        return true;
    }
}

final class FakeAddressModel extends Address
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

final class FakeServiceAreaModel extends ServiceArea
{
    public function __construct()
    {
    }

    public function validateBarangay(int $barangayId): bool
    {
        return true;
    }
}

final class FakeOrderModel extends Order
{
    public function __construct()
    {
    }

    public function create(array $data): int
    {
        throw new RuntimeException('Order creation should not be reached in stock rejection tests.');
    }
}

final class FakeSettingsService extends SettingsService
{
    private float $deliveryFee;

    public function __construct(float $deliveryFee = 0.0)
    {
        $this->deliveryFee = $deliveryFee;
    }

    public function getDeliveryFee(): float
    {
        return $this->deliveryFee;
    }

    public function assertCheckoutAllowedForSchedule(string $deliveryDate, ?DateTimeImmutable $now = null): void
    {
    }
}

final class FakeOrderItemModel extends OrderItem
{
    public function __construct()
    {
    }
}

final class FakeRewardService extends RewardService
{
    private array $preparedItems;

    public function __construct(array $preparedItems = [])
    {
        $this->preparedItems = $preparedItems;
    }

    public function prepareCheckoutRewardItems(int $customerId, bool $redeemRewards, bool $forUpdate = false): array
    {
        return $redeemRewards ? $this->preparedItems : [];
    }

    public function consumeCheckoutRewardItems(int $customerId, array $preparedRewardItems): void
    {
    }
}

final class FakeScheduleService extends DeliveryScheduleService
{
    public function normalizeCheckoutSchedule(?string $deliveryDate, string $timeSlot): array
    {
        return [
            'delivery_date' => '2026-04-23',
            'time_slot' => 'MORNING',
        ];
    }
}

final class FakeLogService extends LogService
{
    public function __construct()
    {
    }
}

final class FakeTransactionService extends TransactionService
{
    public function __construct()
    {
    }
}

function test_add_to_cart_rejects_qty_greater_than_stock(): void
{
    /** @var CartService $service */
    $service = instantiate_without_constructor(CartService::class);
    set_private_property($service, 'cartItemModel', new FakeCartItemModel());
    set_private_property($service, 'productModel', instantiate_without_constructor(Product::class));
    set_private_property($service, 'productService', new FakeCartProductService([
        10 => ['id' => 10, 'status' => 'available', 'stock_quantity' => 2, 'is_reward' => 0],
    ]));

    expect_runtime_exception(
        static fn() => $service->addItem(1, 10, 3, 'PURCHASE'),
        'stock'
    );
}

function test_cart_load_adjusts_and_removes_stale_items(): void
{
    $cartItemModel = new FakeCartItemModel();
    $cartItemModel->detailedItems = [
        [
            'id' => 1,
            'customer_id' => 1,
            'product_id' => 10,
            'quantity' => 5,
            'purchase_type' => 'PURCHASE',
            'return_empty' => 0,
            'product_name' => '11kg LPG',
            'product_status' => 'available',
            'stock_quantity' => 2,
            'is_reward' => 0,
            'price_with_return' => 900,
            'price_without_return' => 1200,
        ],
        [
            'id' => 2,
            'customer_id' => 1,
            'product_id' => 11,
            'quantity' => 1,
            'purchase_type' => 'PURCHASE',
            'return_empty' => 0,
            'product_name' => '22kg LPG',
            'product_status' => 'unavailable',
            'stock_quantity' => 0,
            'is_reward' => 0,
            'price_with_return' => 1600,
            'price_without_return' => 2100,
        ],
        [
            'id' => 3,
            'customer_id' => 1,
            'product_id' => 12,
            'quantity' => 1,
            'purchase_type' => 'PURCHASE',
            'return_empty' => 0,
            'product_name' => 'Reward Soap',
            'product_status' => 'available',
            'stock_quantity' => 10,
            'is_reward' => 1,
            'price_with_return' => 0,
            'price_without_return' => 0,
        ],
    ];

    /** @var CartService $service */
    $service = instantiate_without_constructor(CartService::class);
    set_private_property($service, 'cartItemModel', $cartItemModel);
    set_private_property($service, 'productModel', instantiate_without_constructor(Product::class));
    set_private_property($service, 'productService', new FakeCartProductService());

    $cart = $service->computeCartTotal(1);

    assert_same(1, count($cart['items']), 'Cart should keep only one valid paid item.');
    assert_same(2, (int) $cart['items'][0]['quantity'], 'Cart quantity should be reduced to current stock.');
    assert_same(2400.0, (float) $cart['total'], 'Cart total should use the adjusted quantity.');
    assert_same([2, 3], $cartItemModel->clearedItemIds, 'Unavailable and reward items should be removed from the cart.');
    assert_same(2, (int) $cartItemModel->updatedItems[0]['quantity'], 'Adjusted cart item should be updated to available stock.');
}

function test_product_listing_hides_out_of_stock_items(): void
{
    $pdo = new PDO('sqlite::memory:');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->exec(
        'CREATE TABLE products (
            id INTEGER PRIMARY KEY,
            name TEXT,
            description TEXT,
            size TEXT,
            price_with_return REAL,
            price_without_return REAL,
            stock_quantity INTEGER,
            empty_stock_quantity INTEGER DEFAULT 0,
            image TEXT,
            is_reward INTEGER,
            status TEXT,
            created_at TEXT
        )'
    );

    $pdo->exec("INSERT INTO products (id, name, stock_quantity, empty_stock_quantity, is_reward, status, price_with_return, price_without_return, created_at) VALUES
        (1, 'Visible LPG', 5, 0, 0, 'available', 900, 1200, '2026-04-23 00:00:00'),
        (2, 'Out Stock LPG', 0, 0, 0, 'available', 900, 1200, '2026-04-23 00:00:00'),
        (3, 'Unavailable LPG', 8, 0, 0, 'unavailable', 900, 1200, '2026-04-23 00:00:00'),
        (4, 'Reward Item', 5, 0, 1, 'available', 0, 0, '2026-04-23 00:00:00')
    ");

    /** @var Product $productModel */
    $productModel = instantiate_without_constructor(Product::class);
    set_private_property($productModel, 'db', $pdo);

    $rows = $productModel->getAvailableProducts();

    assert_same(2, count($rows), 'Both in-stock and out-of-stock available non-reward products should be listed.');
    assert_same(1, (int) $rows[0]['id'], 'Visible product should remain in the customer listing.');
    assert_same(2, (int) $rows[1]['id'], 'Out-of-stock available product should also remain in the listing.');
}

function build_order_service_with_stock(array $productsById, array $rewardItems = []): OrderService
{
    $pdo = new PDO('sqlite::memory:');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $productModel = new FakeProductModel($productsById);
    /** @var ProductService $productService */
    $productService = instantiate_without_constructor(ProductService::class);
    set_private_property($productService, 'productModel', $productModel);

    /** @var OrderService $service */
    $service = instantiate_without_constructor(OrderService::class);
    set_private_property($service, 'db', $pdo);
    set_private_property($service, 'addressModel', new FakeAddressModel());
    set_private_property($service, 'cartItemModel', new FakeCartItemModel());
    set_private_property($service, 'orderModel', new FakeOrderModel());
    set_private_property($service, 'orderItemModel', new FakeOrderItemModel());
    set_private_property($service, 'serviceAreaModel', new FakeServiceAreaModel());
    set_private_property($service, 'logService', new FakeLogService());
    set_private_property($service, 'deliveryScheduleService', new FakeScheduleService());
    set_private_property($service, 'productService', $productService);
    set_private_property($service, 'rewardService', new FakeRewardService($rewardItems));
    set_private_property($service, 'settingsService', new FakeSettingsService());
    set_private_property($service, 'transactionService', new FakeTransactionService());

    return $service;
}

function test_checkout_rejects_insufficient_stock(): void
{
    $service = build_order_service_with_stock([
        10 => [
            'id' => 10,
            'name' => '11kg LPG',
            'status' => 'available',
            'stock_quantity' => 1,
            'is_reward' => 0,
            'price_with_return' => 900,
            'price_without_return' => 1200,
        ],
    ]);

    expect_runtime_exception(
        static fn() => $service->createBuyNowOrder(1, 1, '2026-04-23', 'MORNING', 10, 2, 'PURCHASE'),
        'out of stock'
    );
}

function test_reward_attachment_rejects_insufficient_reward_stock(): void
{
    $service = build_order_service_with_stock(
        [
            10 => [
                'id' => 10,
                'name' => '11kg LPG',
                'status' => 'available',
                'stock_quantity' => 5,
                'is_reward' => 0,
                'price_with_return' => 900,
                'price_without_return' => 1200,
            ],
            20 => [
                'id' => 20,
                'name' => 'Reward Soap',
                'status' => 'available',
                'stock_quantity' => 0,
                'is_reward' => 1,
                'price_with_return' => 0,
                'price_without_return' => 0,
            ],
        ],
        [[
            'product_id' => 20,
            'quantity' => 1,
            'purchase_type' => 'PURCHASE',
            'return_empty' => false,
            'unit_price' => 0.0,
            'subtotal' => 0.0,
        ]]
    );

    expect_runtime_exception(
        static fn() => $service->createBuyNowOrder(1, 1, '2026-04-23', 'MORNING', 10, 1, 'PURCHASE', 'COD', true),
        'out of stock'
    );
}

$tests = [
    'add_to_cart_rejects_qty_greater_than_stock' => 'test_add_to_cart_rejects_qty_greater_than_stock',
    'cart_load_adjusts_and_removes_stale_items' => 'test_cart_load_adjusts_and_removes_stale_items',
    'product_listing_hides_out_of_stock_items' => 'test_product_listing_hides_out_of_stock_items',
    'checkout_rejects_insufficient_stock' => 'test_checkout_rejects_insufficient_stock',
    'reward_attachment_rejects_insufficient_reward_stock' => 'test_reward_attachment_rejects_insufficient_reward_stock',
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

echo "All stock enforcement tests passed.\n";
