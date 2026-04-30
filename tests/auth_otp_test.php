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
        $firstName = (string) ($data['first_name'] ?? '');
        $middleName = $data['middle_name'] ?? null;
        $lastName = (string) ($data['last_name'] ?? '');
        $fullName = trim(implode(' ', array_filter([$firstName, is_string($middleName) ? trim($middleName) : '', $lastName], static fn(mixed $value): bool => $value !== '')));
        $record = [
            'id' => $id,
            'name' => $fullName !== '' ? $fullName : (string) ($data['name'] ?? ''),
            'first_name' => $firstName,
            'middle_name' => is_string($middleName) && trim($middleName) !== '' ? trim($middleName) : null,
            'last_name' => $lastName,
            'email' => strtolower((string) $data['email']),
            'password' => $data['password'],
            'role' => $data['role'],
            'contact_number' => $data['contact_number'] ?? null,
            'availability' => $data['availability'] ?? ($data['role'] === 'staff' ? 'Unavailable' : null),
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

        foreach ($this->byEmail as $user) {
            if ((int) ($user['id'] ?? 0) === $id) {
                return $user;
            }
        }

        return null;
    }

    public function updatePasswordAndInvalidateSessions(int $id, string $passwordHash): bool
    {
        foreach ($this->byEmail as $email => $user) {
            if ((int) ($user['id'] ?? 0) === $id) {
                $this->byEmail[$email]['password'] = $passwordHash;
                $this->byEmail[$email]['reset_required'] = 0;
                $this->byEmail[$email]['token_version'] = (int) ($this->byEmail[$email]['token_version'] ?? 0) + 1;
                return true;
            }
        }

        return false;
    }
}

final class FakeEmailOtpModel extends EmailOtp
{
    public array $rows = [];
    public array $upserts = [];
    public array $deletedKeys = [];

    public function __construct()
    {
    }

    private function key(string $email, string $purpose): string
    {
        return strtolower($email) . '|' . strtoupper($purpose);
    }

    public function seed(string $email, string $purpose, string $code, int $attempts = 0, int $expiresOffsetSeconds = 300, int $requestedOffsetSeconds = -120): void
    {
        $now = time();
        $key = $this->key($email, $purpose);
        $this->rows[$key] = [
            'email' => strtolower($email),
            'purpose' => strtoupper($purpose),
            'code_hash' => password_hash($code, PASSWORD_DEFAULT),
            'expires_at' => date('Y-m-d H:i:s', $now + $expiresOffsetSeconds),
            'attempts' => $attempts,
            'requested_at' => date('Y-m-d H:i:s', $now + $requestedOffsetSeconds),
            'created_at' => date('Y-m-d H:i:s', $now + $requestedOffsetSeconds),
            'updated_at' => date('Y-m-d H:i:s', $now + $requestedOffsetSeconds),
        ];
    }

    public function findByEmail(string $email, string $purpose): ?array
    {
        return $this->rows[$this->key($email, $purpose)] ?? null;
    }

    public function findByEmailForUpdate(string $email, string $purpose): ?array
    {
        return $this->findByEmail($email, $purpose);
    }

    public function upsert(string $email, string $purpose, string $codeHash, string $expiresAt, string $requestedAt): void
    {
        $key = $this->key($email, $purpose);
        $this->rows[$key] = [
            'email' => strtolower($email),
            'purpose' => strtoupper($purpose),
            'code_hash' => $codeHash,
            'expires_at' => $expiresAt,
            'attempts' => 0,
            'requested_at' => $requestedAt,
            'created_at' => $requestedAt,
            'updated_at' => $requestedAt,
        ];
        $this->upserts[] = $this->rows[$key];
    }

    public function incrementAttempts(string $email, string $purpose): int
    {
        $key = $this->key($email, $purpose);
        if (!isset($this->rows[$key])) {
            return 0;
        }

        $this->rows[$key]['attempts'] = (int) $this->rows[$key]['attempts'] + 1;
        return (int) $this->rows[$key]['attempts'];
    }

    public function deleteByEmail(string $email, string $purpose): void
    {
        $key = $this->key($email, $purpose);
        unset($this->rows[$key]);
        $this->deletedKeys[] = $key;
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
            'purpose' => EmailOtp::PURPOSE_REGISTER,
            'code' => $code,
        ];
    }

    public function sendPasswordResetOtp(string $email, string $code): void
    {
        if ($this->shouldFail) {
            throw new RuntimeException('SMTP send failed.');
        }

        $this->sentMessages[] = [
            'email' => strtolower($email),
            'purpose' => EmailOtp::PURPOSE_RESET,
            'code' => $code,
        ];
    }
}

final class FakeLogServiceForOtp extends LogService
{
    public function __construct()
    {
    }

    public function logPasswordResetAction(int $actorUserId, string $action, string $description): int
    {
        return 1;
    }
}

function seeded_user(string $email, int $id): array
{
    return [
        'id' => $id,
        'name' => 'Seeded User',
        'first_name' => 'Seeded',
        'middle_name' => null,
        'last_name' => 'User',
        'email' => strtolower($email),
        'password' => password_hash('Password!1', PASSWORD_DEFAULT),
        'role' => 'customer',
        'contact_number' => '09123456789',
        'availability' => null,
        'reset_required' => 0,
        'token_version' => 0,
        'status' => 'active',
        'created_at' => '2026-04-24 00:00:00',
    ];
}

function test_request_otp_hashes_code_and_sends_email(): void
{
    $service = build_auth_service(new FakeUserModelForOtp(), new FakeEmailOtpModel(), new FakeSmtpMailService());
    $otpModel = new FakeEmailOtpModel();
    $mailService = new FakeSmtpMailService();
    $service = build_auth_service(new FakeUserModelForOtp(), $otpModel, $mailService);

    $service->requestRegistrationOtp('new@example.com');

    assert_same(1, count($mailService->sentMessages), 'OTP email should be sent once.');
    assert_same(EmailOtp::PURPOSE_REGISTER, $mailService->sentMessages[0]['purpose'], 'Registration OTP must use REGISTER purpose.');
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

function test_request_otp_is_rate_limited_per_email_and_purpose(): void
{
    $otpModel = new FakeEmailOtpModel();
    $otpModel->seed('rate@example.com', EmailOtp::PURPOSE_REGISTER, '123456', 0, 300, 0);
    $service = build_auth_service(new FakeUserModelForOtp(), $otpModel, new FakeSmtpMailService());

    expect_runtime_exception(
        static fn() => $service->requestRegistrationOtp('rate@example.com'),
        'wait before requesting another OTP'
    );
}

function test_request_otp_resend_invalidates_previous_code(): void
{
    $otpModel = new FakeEmailOtpModel();
    $mailService = new FakeSmtpMailService();
    $service = build_auth_service(new FakeUserModelForOtp(), $otpModel, $mailService);

    $service->requestRegistrationOtp('resend@example.com');
    $firstOtp = $mailService->sentMessages[0]['code'];
    $otpModel->rows['resend@example.com|' . EmailOtp::PURPOSE_REGISTER]['requested_at'] = date('Y-m-d H:i:s', time() - 61);

    $service->requestRegistrationOtp('resend@example.com');
    $secondOtp = $mailService->sentMessages[1]['code'];

    assert_true($firstOtp !== $secondOtp, 'Resend should generate a new OTP.');
    assert_true(
        !password_verify($firstOtp, $otpModel->rows['resend@example.com|' . EmailOtp::PURPOSE_REGISTER]['code_hash']),
        'Previous OTP must be invalid after resend.'
    );
    assert_true(
        password_verify($secondOtp, $otpModel->rows['resend@example.com|' . EmailOtp::PURPOSE_REGISTER]['code_hash']),
        'Latest OTP should be the only valid OTP.'
    );
}

function test_request_otp_send_failure_does_not_leave_active_otp(): void
{
    $otpModel = new FakeEmailOtpModel();
    $mailService = new FakeSmtpMailService();
    $mailService->shouldFail = true;
    $service = build_auth_service(new FakeUserModelForOtp(), $otpModel, $mailService);

    expect_runtime_exception(
        static fn() => $service->requestRegistrationOtp('fail@example.com'),
        'SMTP send failed'
    );

    assert_true(
        !isset($otpModel->rows['fail@example.com|' . EmailOtp::PURPOSE_REGISTER]),
        'Failed email send must not leave an active OTP behind.'
    );
}

function test_register_rejects_invalid_otp_without_creating_user(): void
{
    $otpModel = new FakeEmailOtpModel();
    $otpModel->seed('wrong@example.com', EmailOtp::PURPOSE_REGISTER, '654321');
    $userModel = new FakeUserModelForOtp();
    $service = build_auth_service($userModel, $otpModel, new FakeSmtpMailService());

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
    assert_same(1, (int) $otpModel->rows['wrong@example.com|' . EmailOtp::PURPOSE_REGISTER]['attempts'], 'Invalid OTP should increment attempts.');
}

function test_register_blocks_after_max_attempts(): void
{
    $otpModel = new FakeEmailOtpModel();
    $otpModel->seed('blocked@example.com', EmailOtp::PURPOSE_REGISTER, '333333', 4);
    $userModel = new FakeUserModelForOtp();
    $service = build_auth_service($userModel, $otpModel, new FakeSmtpMailService());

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

    assert_same(5, (int) $otpModel->rows['blocked@example.com|' . EmailOtp::PURPOSE_REGISTER]['attempts'], 'Final invalid attempt should reach the max threshold.');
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
}

function test_expired_otp_is_cleaned_up_on_register_attempt(): void
{
    $otpModel = new FakeEmailOtpModel();
    $otpModel->seed('expired@example.com', EmailOtp::PURPOSE_REGISTER, '444444', 0, -5);
    $service = build_auth_service(new FakeUserModelForOtp(), $otpModel, new FakeSmtpMailService());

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

    assert_true(!isset($otpModel->rows['expired@example.com|' . EmailOtp::PURPOSE_REGISTER]), 'Expired OTP should be deleted when encountered.');
}

function test_register_creates_user_only_after_valid_otp(): void
{
    $otpModel = new FakeEmailOtpModel();
    $otpModel->seed('rider@example.com', EmailOtp::PURPOSE_REGISTER, '222222');
    $userModel = new FakeUserModelForOtp();
    $service = build_auth_service($userModel, $otpModel, new FakeSmtpMailService());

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
    assert_same('rider@example.com|' . EmailOtp::PURPOSE_REGISTER, $otpModel->deletedKeys[0] ?? null, 'OTP row should be deleted after successful registration.');
    assert_same('rider@example.com', strtolower((string) ($result['user']['email'] ?? '')), 'Admin rider creation should return created user.');
}

function test_register_rejects_invalid_contact_number(): void
{
    $otpModel = new FakeEmailOtpModel();
    $otpModel->seed('contact@example.com', EmailOtp::PURPOSE_REGISTER, '555555');
    $userModel = new FakeUserModelForOtp();
    $service = build_auth_service($userModel, $otpModel, new FakeSmtpMailService());

    expect_runtime_exception(function () use ($service): void {
        $service->register([
            'name' => 'Bad Contact',
            'email' => 'contact@example.com',
            'password' => 'Password!1',
            'otp_code' => '555555',
            'role' => 'customer',
            'contact_number' => '12345',
        ], ['role' => 'guest']);
    }, 'Contact number must be exactly 11 digits');

    assert_same(0, count($userModel->createdUsers), 'Invalid contact number must not create a user.');
    assert_true(isset($otpModel->rows['contact@example.com|' . EmailOtp::PURPOSE_REGISTER]), 'Contact validation should not consume the OTP record.');
}

function test_register_rejects_missing_contact_number(): void
{
    $otpModel = new FakeEmailOtpModel();
    $otpModel->seed('missingcontact@example.com', EmailOtp::PURPOSE_REGISTER, '777777');
    $userModel = new FakeUserModelForOtp();
    $service = build_auth_service($userModel, $otpModel, new FakeSmtpMailService());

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
    assert_true(isset($otpModel->rows['missingcontact@example.com|' . EmailOtp::PURPOSE_REGISTER]), 'Missing contact number validation should not consume the OTP record.');
}

function test_register_rejects_weak_password(): void
{
    $otpModel = new FakeEmailOtpModel();
    $otpModel->seed('weakpass@example.com', EmailOtp::PURPOSE_REGISTER, '666666');
    $userModel = new FakeUserModelForOtp();
    $service = build_auth_service($userModel, $otpModel, new FakeSmtpMailService());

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
    assert_true(isset($otpModel->rows['weakpass@example.com|' . EmailOtp::PURPOSE_REGISTER]), 'Weak password validation should not consume the OTP record.');
}

function test_request_password_reset_otp_is_generic_for_unknown_email(): void
{
    $otpModel = new FakeEmailOtpModel();
    $mailService = new FakeSmtpMailService();
    $service = build_auth_service(new FakeUserModelForOtp(), $otpModel, $mailService);

    $service->requestPasswordResetOtp('unknown@example.com');

    assert_same(0, count($mailService->sentMessages), 'Unknown reset email must not trigger SMTP send.');
    assert_same(0, count($otpModel->rows), 'Unknown reset email must not create OTP rows.');
}

function test_request_password_reset_otp_uses_reset_purpose(): void
{
    $userModel = new FakeUserModelForOtp();
    $userModel->byEmail['reset@example.com'] = seeded_user('reset@example.com', 55);
    $otpModel = new FakeEmailOtpModel();
    $mailService = new FakeSmtpMailService();
    $service = build_auth_service($userModel, $otpModel, $mailService);

    $service->requestPasswordResetOtp('reset@example.com');

    assert_same(1, count($mailService->sentMessages), 'Known reset email should trigger SMTP send.');
    assert_same(EmailOtp::PURPOSE_RESET, $mailService->sentMessages[0]['purpose'], 'Reset flow must use RESET purpose.');
    assert_true(isset($otpModel->rows['reset@example.com|' . EmailOtp::PURPOSE_RESET]), 'RESET OTP row should be stored separately.');
}

function test_reset_password_requires_valid_reset_otp(): void
{
    $userModel = new FakeUserModelForOtp();
    $userModel->byEmail['resetvalid@example.com'] = seeded_user('resetvalid@example.com', 77);
    $otpModel = new FakeEmailOtpModel();
    $otpModel->seed('resetvalid@example.com', EmailOtp::PURPOSE_RESET, '121212');
    $service = build_auth_service($userModel, $otpModel, new FakeSmtpMailService());

    expect_runtime_exception(function () use ($service): void {
        $service->resetPasswordByOtp('resetvalid@example.com', '999999', 'NewPassword!1');
    }, 'Invalid OTP code');

    assert_same(1, (int) $otpModel->rows['resetvalid@example.com|' . EmailOtp::PURPOSE_RESET]['attempts'], 'Invalid reset OTP should increment attempts.');
}

function test_reset_password_updates_password_only_after_valid_reset_otp(): void
{
    $userModel = new FakeUserModelForOtp();
    $userModel->byEmail['resetok@example.com'] = seeded_user('resetok@example.com', 88);
    $otpModel = new FakeEmailOtpModel();
    $otpModel->seed('resetok@example.com', EmailOtp::PURPOSE_RESET, '232323');
    $service = build_auth_service($userModel, $otpModel, new FakeSmtpMailService());

    $service->resetPasswordByOtp('resetok@example.com', '232323', 'NewPassword!1');

    assert_true(password_verify('NewPassword!1', $userModel->byEmail['resetok@example.com']['password']), 'Password should update after valid reset OTP.');
    assert_true(!isset($otpModel->rows['resetok@example.com|' . EmailOtp::PURPOSE_RESET]), 'RESET OTP should be deleted after successful password reset.');
    assert_same(1, (int) $userModel->byEmail['resetok@example.com']['token_version'], 'Successful reset should invalidate all existing sessions by rotating token version.');
}

function test_reset_password_invalidates_old_session_payloads(): void
{
    $userModel = new FakeUserModelForOtp();
    $userModel->byEmail['sessionreset@example.com'] = seeded_user('sessionreset@example.com', 99);
    $otpModel = new FakeEmailOtpModel();
    $otpModel->seed('sessionreset@example.com', EmailOtp::PURPOSE_RESET, '343434');
    $service = build_auth_service($userModel, $otpModel, new FakeSmtpMailService());

    $beforePayload = [
        'sub' => 99,
        'token_version' => 0,
    ];
    assert_true($service->validateTokenAccess($beforePayload) !== null, 'Existing token payload should be valid before password reset.');

    $service->resetPasswordByOtp('sessionreset@example.com', '343434', 'NewPassword!1');

    assert_true($service->validateTokenAccess($beforePayload) === null, 'Old token payload must be invalid after password reset.');
    assert_true($service->validateTokenAccess([
        'sub' => 99,
        'token_version' => 1,
    ]) !== null, 'Only the rotated token version should remain valid after password reset.');
}

function test_reset_password_rejects_reuse_of_current_password(): void
{
    $userModel = new FakeUserModelForOtp();
    $userModel->byEmail['reuse@example.com'] = seeded_user('reuse@example.com', 101);
    $otpModel = new FakeEmailOtpModel();
    $otpModel->seed('reuse@example.com', EmailOtp::PURPOSE_RESET, '454545');
    $service = build_auth_service($userModel, $otpModel, new FakeSmtpMailService());

    expect_runtime_exception(function () use ($service): void {
        $service->resetPasswordByOtp('reuse@example.com', '454545', 'Password!1');
    }, 'different from the current password');

    assert_true(isset($otpModel->rows['reuse@example.com|' . EmailOtp::PURPOSE_RESET]), 'Password reuse rejection should not consume the reset OTP.');
    assert_same(0, (int) $userModel->byEmail['reuse@example.com']['token_version'], 'Password reuse rejection must not invalidate sessions.');
}

$tests = [
    'request_otp_hashes_code_and_sends_email' => 'test_request_otp_hashes_code_and_sends_email',
    'request_otp_is_rate_limited_per_email_and_purpose' => 'test_request_otp_is_rate_limited_per_email_and_purpose',
    'request_otp_resend_invalidates_previous_code' => 'test_request_otp_resend_invalidates_previous_code',
    'request_otp_send_failure_does_not_leave_active_otp' => 'test_request_otp_send_failure_does_not_leave_active_otp',
    'register_rejects_invalid_otp_without_creating_user' => 'test_register_rejects_invalid_otp_without_creating_user',
    'register_blocks_after_max_attempts' => 'test_register_blocks_after_max_attempts',
    'expired_otp_is_cleaned_up_on_register_attempt' => 'test_expired_otp_is_cleaned_up_on_register_attempt',
    'register_creates_user_only_after_valid_otp' => 'test_register_creates_user_only_after_valid_otp',
    'register_rejects_invalid_contact_number' => 'test_register_rejects_invalid_contact_number',
    'register_rejects_missing_contact_number' => 'test_register_rejects_missing_contact_number',
    'register_rejects_weak_password' => 'test_register_rejects_weak_password',
    'request_password_reset_otp_is_generic_for_unknown_email' => 'test_request_password_reset_otp_is_generic_for_unknown_email',
    'request_password_reset_otp_uses_reset_purpose' => 'test_request_password_reset_otp_uses_reset_purpose',
    'reset_password_requires_valid_reset_otp' => 'test_reset_password_requires_valid_reset_otp',
    'reset_password_updates_password_only_after_valid_reset_otp' => 'test_reset_password_updates_password_only_after_valid_reset_otp',
    'reset_password_invalidates_old_session_payloads' => 'test_reset_password_invalidates_old_session_payloads',
    'reset_password_rejects_reuse_of_current_password' => 'test_reset_password_rejects_reuse_of_current_password',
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
