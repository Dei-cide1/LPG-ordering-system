<?php

declare(strict_types=1);

require_once __DIR__ . '/../backend/services/AuthService.php';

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

function build_auth_service(FakeUserModelForOtp $userModel, FakeEmailOtpModel $otpModel, FakeSmtpMailService $mailService): AuthService
{
    $reflection = new ReflectionClass(AuthService::class);
    /** @var AuthService $service */
    $service = $reflection->newInstanceWithoutConstructor();

    $db = new PDO('sqlite::memory:');
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    set_private_property($service, 'db', $db);
    set_private_property($service, 'userModel', $userModel);
    set_private_property($service, 'emailOtpModel', $otpModel);
    set_private_property($service, 'mailService', $mailService);
    set_private_property($service, 'passwordResetModel', new FakePasswordResetModel());
    set_private_property($service, 'logService', new FakeLogServiceForOtp());

    return $service;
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

final class FakeUserModelForOtp extends User
{
    public array $byEmail = [];
    public array $createdUsers = [];
    public int $nextId = 100;

    public function __construct()
    {
    }

    public function findByEmail(string $email): ?array
    {
        return $this->byEmail[strtolower($email)] ?? null;
    }

    public function createUser(array $data): int
    {
        $id = $this->nextId++;
        $record = [
            'id' => $id,
            'name' => $data['name'],
            'email' => strtolower((string) $data['email']),
            'password' => $data['password'],
            'role' => $data['role'],
            'contact_number' => $data['contact_number'] ?? null,
            'availability' => $data['availability'] ?? 'Unavailable',
            'reset_required' => (int) ($data['reset_required'] ?? 0),
            'token_version' => (int) ($data['token_version'] ?? 0),
            'status' => $data['status'] ?? 'active',
            'created_at' => '2026-04-24 00:00:00',
        ];

        $this->createdUsers[] = $record;
        $this->byEmail[$record['email']] = $record;

        return $id;
    }

    public function findById(int $id): ?array
    {
        foreach ($this->createdUsers as $user) {
            if ((int) $user['id'] === $id) {
                return $user;
            }
        }

        return null;
    }
}

final class FakeEmailOtpModel extends EmailOtp
{
    public array $rows = [];
    public array $upserts = [];
    public array $deletedEmails = [];

    public function __construct()
    {
    }

    public function findByEmail(string $email): ?array
    {
        return $this->rows[strtolower($email)] ?? null;
    }

    public function findByEmailForUpdate(string $email): ?array
    {
        return $this->findByEmail($email);
    }

    public function upsert(string $email, string $codeHash, string $expiresAt, string $requestedAt): void
    {
        $normalizedEmail = strtolower($email);
        $this->rows[$normalizedEmail] = [
            'email' => $normalizedEmail,
            'code_hash' => $codeHash,
            'expires_at' => $expiresAt,
            'attempts' => 0,
            'requested_at' => $requestedAt,
            'created_at' => $requestedAt,
            'updated_at' => $requestedAt,
        ];
        $this->upserts[] = $this->rows[$normalizedEmail];
    }

    public function incrementAttempts(string $email): int
    {
        $normalizedEmail = strtolower($email);
        if (!isset($this->rows[$normalizedEmail])) {
            return 0;
        }

        $this->rows[$normalizedEmail]['attempts'] = (int) $this->rows[$normalizedEmail]['attempts'] + 1;
        return (int) $this->rows[$normalizedEmail]['attempts'];
    }

    public function deleteByEmail(string $email): void
    {
        $normalizedEmail = strtolower($email);
        unset($this->rows[$normalizedEmail]);
        $this->deletedEmails[] = $normalizedEmail;
    }
}

final class FakeSmtpMailService extends SmtpMailService
{
    public array $sentMessages = [];
    public bool $shouldFail = false;

    public function __construct()
    {
    }

    public function sendRegistrationOtp(string $email, string $code): void
    {
        if ($this->shouldFail) {
            throw new RuntimeException('SMTP send failed.');
        }

        $this->sentMessages[] = [
            'email' => strtolower($email),
            'code' => $code,
        ];
    }
}

final class FakePasswordResetModel extends PasswordReset
{
    public function __construct()
    {
    }
}

final class FakeLogServiceForOtp extends LogService
{
    public function __construct()
    {
    }
}

function test_request_otp_hashes_code_and_sends_email(): void
{
    $userModel = new FakeUserModelForOtp();
    $otpModel = new FakeEmailOtpModel();
    $mailService = new FakeSmtpMailService();
    $service = build_auth_service($userModel, $otpModel, $mailService);

    $service->requestRegistrationOtp('new@example.com');

    assert_same(1, count($mailService->sentMessages), 'OTP email should be sent once.');
    assert_same(1, count($otpModel->upserts), 'OTP record should be upserted once.');
    assert_true(
        $otpModel->upserts[0]['code_hash'] !== $mailService->sentMessages[0]['code'],
        'Stored OTP must be hashed, not plain text.'
    );
    assert_true(
        password_verify($mailService->sentMessages[0]['code'], $otpModel->upserts[0]['code_hash']),
        'Stored OTP hash should verify against sent OTP.'
    );
}

function test_request_otp_is_rate_limited_per_email(): void
{
    $userModel = new FakeUserModelForOtp();
    $otpModel = new FakeEmailOtpModel();
    $mailService = new FakeSmtpMailService();
    $otpModel->rows['rate@example.com'] = [
        'email' => 'rate@example.com',
        'code_hash' => password_hash('123456', PASSWORD_DEFAULT),
        'expires_at' => date('Y-m-d H:i:s', time() + 300),
        'attempts' => 0,
        'requested_at' => date('Y-m-d H:i:s'),
        'created_at' => date('Y-m-d H:i:s'),
        'updated_at' => date('Y-m-d H:i:s'),
    ];
    $service = build_auth_service($userModel, $otpModel, $mailService);

    expect_runtime_exception(
        static fn() => $service->requestRegistrationOtp('rate@example.com'),
        'wait before requesting another OTP'
    );
}

function test_request_otp_resend_invalidates_previous_code(): void
{
    $userModel = new FakeUserModelForOtp();
    $otpModel = new FakeEmailOtpModel();
    $mailService = new FakeSmtpMailService();
    $service = build_auth_service($userModel, $otpModel, $mailService);

    $service->requestRegistrationOtp('resend@example.com');
    $firstOtp = $mailService->sentMessages[0]['code'];
    $otpModel->rows['resend@example.com']['requested_at'] = date('Y-m-d H:i:s', time() - 61);

    $service->requestRegistrationOtp('resend@example.com');
    $secondOtp = $mailService->sentMessages[1]['code'];

    assert_true($firstOtp !== $secondOtp, 'Resend should generate a new OTP.');
    assert_true(
        !password_verify($firstOtp, $otpModel->rows['resend@example.com']['code_hash']),
        'Previous OTP must be invalid after resend.'
    );
    assert_true(
        password_verify($secondOtp, $otpModel->rows['resend@example.com']['code_hash']),
        'Latest OTP should be the only valid OTP.'
    );
}

function test_request_otp_send_failure_does_not_leave_active_otp(): void
{
    $userModel = new FakeUserModelForOtp();
    $otpModel = new FakeEmailOtpModel();
    $mailService = new FakeSmtpMailService();
    $mailService->shouldFail = true;
    $service = build_auth_service($userModel, $otpModel, $mailService);

    expect_runtime_exception(
        static fn() => $service->requestRegistrationOtp('fail@example.com'),
        'SMTP send failed'
    );

    assert_true(
        !isset($otpModel->rows['fail@example.com']),
        'Failed email send must not leave an active OTP behind.'
    );
}

function test_register_rejects_invalid_otp_without_creating_user(): void
{
    $userModel = new FakeUserModelForOtp();
    $otpModel = new FakeEmailOtpModel();
    $mailService = new FakeSmtpMailService();
    $otpModel->rows['wrong@example.com'] = [
        'email' => 'wrong@example.com',
        'code_hash' => password_hash('654321', PASSWORD_DEFAULT),
        'expires_at' => date('Y-m-d H:i:s', time() + 300),
        'attempts' => 0,
        'requested_at' => date('Y-m-d H:i:s', time() - 120),
        'created_at' => date('Y-m-d H:i:s', time() - 120),
        'updated_at' => date('Y-m-d H:i:s', time() - 120),
    ];
    $service = build_auth_service($userModel, $otpModel, $mailService);

    expect_runtime_exception(function () use ($service): void {
        $service->register([
            'name' => 'Wrong OTP',
            'email' => 'wrong@example.com',
            'password' => 'Password!1',
            'otp_code' => '111111',
            'role' => 'customer',
            'contact_number' => '09123456789',
        ], ['role' => 'guest']);
    }, 'Invalid OTP code');

    assert_same(0, count($userModel->createdUsers), 'User must not be created for invalid OTP.');
    assert_same(1, (int) $otpModel->rows['wrong@example.com']['attempts'], 'Invalid OTP should increment attempts.');
}

function test_register_blocks_after_max_attempts(): void
{
    $userModel = new FakeUserModelForOtp();
    $otpModel = new FakeEmailOtpModel();
    $mailService = new FakeSmtpMailService();
    $otpModel->rows['blocked@example.com'] = [
        'email' => 'blocked@example.com',
        'code_hash' => password_hash('333333', PASSWORD_DEFAULT),
        'expires_at' => date('Y-m-d H:i:s', time() + 300),
        'attempts' => 4,
        'requested_at' => date('Y-m-d H:i:s', time() - 120),
        'created_at' => date('Y-m-d H:i:s', time() - 120),
        'updated_at' => date('Y-m-d H:i:s', time() - 120),
    ];
    $service = build_auth_service($userModel, $otpModel, $mailService);

    expect_runtime_exception(function () use ($service): void {
        $service->register([
            'name' => 'Blocked User',
            'email' => 'blocked@example.com',
            'password' => 'Password!1',
            'otp_code' => '000000',
            'role' => 'customer',
            'contact_number' => '09123456789',
        ], ['role' => 'guest']);
    }, 'attempts exceeded');

    assert_same(5, (int) $otpModel->rows['blocked@example.com']['attempts'], 'Final invalid attempt should reach the max threshold.');
    assert_same(0, count($userModel->createdUsers), 'Blocked OTP must not create any user.');

    expect_runtime_exception(function () use ($service): void {
        $service->register([
            'name' => 'Blocked User',
            'email' => 'blocked@example.com',
            'password' => 'Password!1',
            'otp_code' => '333333',
            'role' => 'customer',
            'contact_number' => '09123456789',
        ], ['role' => 'guest']);
    }, 'attempts exceeded');

    assert_same(5, (int) $otpModel->rows['blocked@example.com']['attempts'], 'Blocked OTP should stay capped under the same active record.');
}

function test_expired_otp_is_cleaned_up_on_register_attempt(): void
{
    $userModel = new FakeUserModelForOtp();
    $otpModel = new FakeEmailOtpModel();
    $mailService = new FakeSmtpMailService();
    $otpModel->rows['expired@example.com'] = [
        'email' => 'expired@example.com',
        'code_hash' => password_hash('444444', PASSWORD_DEFAULT),
        'expires_at' => date('Y-m-d H:i:s', time() - 5),
        'attempts' => 0,
        'requested_at' => date('Y-m-d H:i:s', time() - 120),
        'created_at' => date('Y-m-d H:i:s', time() - 120),
        'updated_at' => date('Y-m-d H:i:s', time() - 120),
    ];
    $service = build_auth_service($userModel, $otpModel, $mailService);

    expect_runtime_exception(function () use ($service): void {
        $service->register([
            'name' => 'Expired User',
            'email' => 'expired@example.com',
            'password' => 'Password!1',
            'otp_code' => '444444',
            'role' => 'customer',
            'contact_number' => '09123456789',
        ], ['role' => 'guest']);
    }, 'OTP has expired');

    assert_true(!isset($otpModel->rows['expired@example.com']), 'Expired OTP should be deleted when encountered.');
    assert_same('expired@example.com', $otpModel->deletedEmails[0] ?? null, 'Expired OTP cleanup should target the same email.');
}

function test_register_creates_user_only_after_valid_otp(): void
{
    $userModel = new FakeUserModelForOtp();
    $otpModel = new FakeEmailOtpModel();
    $mailService = new FakeSmtpMailService();
    $otpModel->rows['rider@example.com'] = [
        'email' => 'rider@example.com',
        'code_hash' => password_hash('222222', PASSWORD_DEFAULT),
        'expires_at' => date('Y-m-d H:i:s', time() + 300),
        'attempts' => 0,
        'requested_at' => date('Y-m-d H:i:s', time() - 120),
        'created_at' => date('Y-m-d H:i:s', time() - 120),
        'updated_at' => date('Y-m-d H:i:s', time() - 120),
    ];
    $service = build_auth_service($userModel, $otpModel, $mailService);

    $result = $service->register([
        'name' => 'New Rider',
        'email' => 'rider@example.com',
        'password' => 'Password!1',
        'otp_code' => '222222',
        'role' => 'staff',
        'contact_number' => '09123456789',
    ], ['role' => 'admin']);

    assert_same(1, count($userModel->createdUsers), 'Exactly one user should be created.');
    assert_same('staff', $userModel->createdUsers[0]['role'], 'Admin rider creation should stay staff role.');
    assert_same('rider@example.com', $otpModel->deletedEmails[0] ?? null, 'OTP row should be deleted after successful registration.');
    assert_same('rider@example.com', strtolower((string) ($result['user']['email'] ?? '')), 'Admin rider creation should return created user.');
}

function test_register_rejects_invalid_contact_number(): void
{
    $userModel = new FakeUserModelForOtp();
    $otpModel = new FakeEmailOtpModel();
    $mailService = new FakeSmtpMailService();
    $otpModel->rows['contact@example.com'] = [
        'email' => 'contact@example.com',
        'code_hash' => password_hash('555555', PASSWORD_DEFAULT),
        'expires_at' => date('Y-m-d H:i:s', time() + 300),
        'attempts' => 0,
        'requested_at' => date('Y-m-d H:i:s', time() - 120),
        'created_at' => date('Y-m-d H:i:s', time() - 120),
        'updated_at' => date('Y-m-d H:i:s', time() - 120),
    ];
    $service = build_auth_service($userModel, $otpModel, $mailService);

    expect_runtime_exception(function () use ($service): void {
        $service->register([
            'name' => 'Bad Contact',
            'email' => 'contact@example.com',
            'password' => 'password123',
            'otp_code' => '555555',
            'role' => 'customer',
            'contact_number' => '12345',
        ], ['role' => 'guest']);
    }, 'Contact number must be exactly 11 digits');

    assert_same(0, count($userModel->createdUsers), 'Invalid contact number must not create a user.');
    assert_true(isset($otpModel->rows['contact@example.com']), 'Contact validation should not consume the OTP record.');
}

function test_register_rejects_missing_contact_number(): void
{
    $userModel = new FakeUserModelForOtp();
    $otpModel = new FakeEmailOtpModel();
    $mailService = new FakeSmtpMailService();
    $otpModel->rows['missingcontact@example.com'] = [
        'email' => 'missingcontact@example.com',
        'code_hash' => password_hash('777777', PASSWORD_DEFAULT),
        'expires_at' => date('Y-m-d H:i:s', time() + 300),
        'attempts' => 0,
        'requested_at' => date('Y-m-d H:i:s', time() - 120),
        'created_at' => date('Y-m-d H:i:s', time() - 120),
        'updated_at' => date('Y-m-d H:i:s', time() - 120),
    ];
    $service = build_auth_service($userModel, $otpModel, $mailService);

    expect_runtime_exception(function () use ($service): void {
        $service->register([
            'name' => 'Missing Contact',
            'email' => 'missingcontact@example.com',
            'password' => 'Password!1',
            'otp_code' => '777777',
            'role' => 'customer',
            'contact_number' => '',
        ], ['role' => 'guest']);
    }, 'Contact number is required');

    assert_same(0, count($userModel->createdUsers), 'Missing contact number must not create a user.');
    assert_true(isset($otpModel->rows['missingcontact@example.com']), 'Missing contact number validation should not consume the OTP record.');
}

function test_register_rejects_weak_password(): void
{
    $userModel = new FakeUserModelForOtp();
    $otpModel = new FakeEmailOtpModel();
    $mailService = new FakeSmtpMailService();
    $otpModel->rows['weakpass@example.com'] = [
        'email' => 'weakpass@example.com',
        'code_hash' => password_hash('666666', PASSWORD_DEFAULT),
        'expires_at' => date('Y-m-d H:i:s', time() + 300),
        'attempts' => 0,
        'requested_at' => date('Y-m-d H:i:s', time() - 120),
        'created_at' => date('Y-m-d H:i:s', time() - 120),
        'updated_at' => date('Y-m-d H:i:s', time() - 120),
    ];
    $service = build_auth_service($userModel, $otpModel, $mailService);

    expect_runtime_exception(function () use ($service): void {
        $service->register([
            'name' => 'Weak Password',
            'email' => 'weakpass@example.com',
            'password' => 'password1',
            'otp_code' => '666666',
            'role' => 'customer',
            'contact_number' => '09123456789',
        ], ['role' => 'guest']);
    }, 'Password must be at least 8 characters');

    assert_same(0, count($userModel->createdUsers), 'Weak password must not create a user.');
    assert_true(isset($otpModel->rows['weakpass@example.com']), 'Weak password validation should not consume the OTP record.');
}

$tests = [
    'request_otp_hashes_code_and_sends_email' => 'test_request_otp_hashes_code_and_sends_email',
    'request_otp_is_rate_limited_per_email' => 'test_request_otp_is_rate_limited_per_email',
    'request_otp_resend_invalidates_previous_code' => 'test_request_otp_resend_invalidates_previous_code',
    'request_otp_send_failure_does_not_leave_active_otp' => 'test_request_otp_send_failure_does_not_leave_active_otp',
    'register_rejects_invalid_otp_without_creating_user' => 'test_register_rejects_invalid_otp_without_creating_user',
    'register_blocks_after_max_attempts' => 'test_register_blocks_after_max_attempts',
    'expired_otp_is_cleaned_up_on_register_attempt' => 'test_expired_otp_is_cleaned_up_on_register_attempt',
    'register_creates_user_only_after_valid_otp' => 'test_register_creates_user_only_after_valid_otp',
    'register_rejects_invalid_contact_number' => 'test_register_rejects_invalid_contact_number',
    'register_rejects_missing_contact_number' => 'test_register_rejects_missing_contact_number',
    'register_rejects_weak_password' => 'test_register_rejects_weak_password',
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

echo "All auth OTP tests passed.\n";
