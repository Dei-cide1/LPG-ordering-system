<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../models/EmailOtp.php';
require_once __DIR__ . '/../models/User.php';
require_once __DIR__ . '/LogService.php';
require_once __DIR__ . '/MailServiceFactory.php';
require_once __DIR__ . '/MailServiceInterface.php';
require_once __DIR__ . '/SmtpMailService.php';
require_once __DIR__ . '/TokenService.php';

class AuthService
{
    private const OTP_EXPIRY_SECONDS = 300;
    private const OTP_MAX_ATTEMPTS = 5;
    private const OTP_REQUEST_INTERVAL_SECONDS = 60;
    private const PASSWORD_PATTERN = '/^(?=.*[a-z])(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,}$/';

    private PDO $db;
    private LogService $logService;
    private EmailOtp $emailOtpModel;
    private ?MailServiceInterface $mailService;
    private User $userModel;

    public function __construct()
    {
        $this->db = Database::getConnection();
        $this->logService = new LogService();
        $this->emailOtpModel = new EmailOtp();
        $this->mailService = null;
        $this->userModel = new User();
    }

    public function requestRegistrationOtp(string $email): void
    {
        $normalizedEmail = strtolower(trim($email));
        if ($normalizedEmail === '' || filter_var($normalizedEmail, FILTER_VALIDATE_EMAIL) === false) {
            throw new InvalidArgumentException('Invalid email address.', 422);
        }

        if ($this->userModel->findByEmail($normalizedEmail)) {
            throw new RuntimeException('Email is already registered.', 409);
        }

        $this->requestOtpForPurpose($normalizedEmail, EmailOtp::PURPOSE_REGISTER);
    }

    public function register(array $data, array $actor): array
    {
        $requestedRole = trim((string) ($data['role'] ?? 'customer'));
        $requesterRole = trim((string) ($actor['role'] ?? 'guest'));
        $effectiveRole = $this->resolveRegistrationRole($requesterRole, $requestedRole);
        $password = (string) ($data['password'] ?? '');
        $otpCode = trim((string) ($data['otp_code'] ?? ''));
        $contactNumber = $this->normalizeContactNumber($data['contact_number'] ?? null);
        $nameParts = $this->resolveRegistrationNameParts($data);

        $this->assertPasswordStrength($password);

        if ($otpCode === '') {
            throw new RuntimeException('OTP code is required.', 422);
        }

        $email = strtolower((string) $data['email']);
        $passwordHash = password_hash($password, PASSWORD_DEFAULT);
        $this->db->beginTransaction();

        try {
            $existingUser = $this->userModel->findByEmail($email);
            if ($existingUser) {
                throw new RuntimeException('Email is already registered.', 409);
            }

            $otpRow = $this->emailOtpModel->findByEmailForUpdate($email, EmailOtp::PURPOSE_REGISTER);
            $this->assertOtpState($otpRow, EmailOtp::PURPOSE_REGISTER);

            if (!password_verify($otpCode, (string) $otpRow['code_hash'])) {
                $attempts = $this->emailOtpModel->incrementAttempts($email, EmailOtp::PURPOSE_REGISTER);
                $this->db->commit();

                if ($attempts >= self::OTP_MAX_ATTEMPTS) {
                    throw new RuntimeException('OTP verification attempts exceeded. Request a new OTP.', 422);
                }

                throw new RuntimeException('Invalid OTP code.', 422);
            }

            $userId = $this->userModel->createUser([
                'name' => $this->composeFullName($nameParts),
                'first_name' => $nameParts['first_name'],
                'middle_name' => $nameParts['middle_name'],
                'last_name' => $nameParts['last_name'],
                'email' => $email,
                'password' => $passwordHash,
                'role' => $effectiveRole,
                'contact_number' => $contactNumber,
                'availability' => 'Unavailable',
                'reset_required' => 0,
                'token_version' => 0,
                'status' => 'active',
            ]);
            $this->emailOtpModel->deleteByEmail($email, EmailOtp::PURPOSE_REGISTER);
            $this->db->commit();
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $error;
        }

        if ($requesterRole === 'admin') {
            $user = $this->getActiveUserById($userId);
            if (!$user) {
                throw new RuntimeException('User account not available.', 500);
            }

            return [
                'user' => $this->toAuthUserData($user),
            ];
        }

        return $this->issueAuthPayload($userId);
    }

    public function requestPasswordResetOtp(string $email): void
    {
        $normalizedEmail = strtolower(trim($email));
        if ($normalizedEmail === '' || filter_var($normalizedEmail, FILTER_VALIDATE_EMAIL) === false) {
            throw new InvalidArgumentException('Invalid email address.', 422);
        }

        if (!$this->userModel->findByEmail($normalizedEmail)) {
            return;
        }

        $this->requestOtpForPurpose($normalizedEmail, EmailOtp::PURPOSE_RESET);
    }

    public function resetPasswordByOtp(string $email, string $otpCode, string $newPassword): void
    {
        $normalizedEmail = strtolower(trim($email));
        if ($normalizedEmail === '' || filter_var($normalizedEmail, FILTER_VALIDATE_EMAIL) === false) {
            throw new InvalidArgumentException('Invalid email address.', 422);
        }

        $this->assertPasswordStrength($newPassword);

        $normalizedOtpCode = trim($otpCode);
        if ($normalizedOtpCode === '') {
            throw new RuntimeException('OTP code is required.', 422);
        }

        $this->db->beginTransaction();

        try {
            $user = $this->userModel->findByEmail($normalizedEmail);
            $otpRow = $this->emailOtpModel->findByEmailForUpdate($normalizedEmail, EmailOtp::PURPOSE_RESET);
            $this->assertOtpState($otpRow, EmailOtp::PURPOSE_RESET);

            if (!$user) {
                throw new RuntimeException('OTP has expired. Request a new OTP.', 422);
            }

            if (!password_verify($normalizedOtpCode, (string) $otpRow['code_hash'])) {
                $attempts = $this->emailOtpModel->incrementAttempts($normalizedEmail, EmailOtp::PURPOSE_RESET);
                $this->db->commit();

                if ($attempts >= self::OTP_MAX_ATTEMPTS) {
                    throw new RuntimeException('OTP verification attempts exceeded. Request a new OTP.', 422);
                }

                throw new RuntimeException('Invalid OTP code.', 422);
            }

            if (password_verify($newPassword, (string) $user['password'])) {
                throw new RuntimeException('New password must be different from the current password.', 422);
            }

            $passwordHash = password_hash($newPassword, PASSWORD_DEFAULT);
            $updated = $this->userModel->updatePasswordAndInvalidateSessions((int) $user['id'], $passwordHash);
            if (!$updated) {
                throw new RuntimeException('Unable to update user password.', 500);
            }

            $this->emailOtpModel->deleteByEmail($normalizedEmail, EmailOtp::PURPOSE_RESET);
            $this->db->commit();

            $this->logService->logPasswordResetAction(
                (int) $user['id'],
                'PASSWORD_RESET_COMPLETED',
                'Password reset completed using verified email OTP.'
            );
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $error;
        }
    }

    public function login(string $email, string $password): array
    {
        $user = $this->userModel->findByEmail(strtolower($email));

        if (!$user || !password_verify($password, $user['password'])) {
            throw new RuntimeException('Invalid email or password.');
        }

        if ($user['status'] !== 'active') {
            throw new RuntimeException('This account is inactive.');
        }

        if (!empty($user['reset_required'])) {
            throw new RuntimeException('Password reset is required before login.');
        }

        return $this->issueAuthPayload((int) $user['id']);
    }

    public function logoutAllSessions(int $userId): void
    {
        $updated = $this->userModel->updateTokenVersion($userId);
        if (!$updated) {
            throw new RuntimeException('Unable to update session version.');
        }
    }

    public function getActiveUserById(int $userId): ?array
    {
        $user = $this->userModel->findById($userId);
        if (!$user || $user['status'] !== 'active') {
            return null;
        }

        return $user;
    }

    public function validateTokenAccess(array $payload): ?array
    {
        $userId = (int) ($payload['sub'] ?? 0);
        $tokenVersion = (int) ($payload['token_version'] ?? -1);

        if ($userId <= 0) {
            return null;
        }

        $user = $this->getActiveUserById($userId);
        if (!$user) {
            return null;
        }

        if ((int) $user['token_version'] !== $tokenVersion) {
            return null;
        }

        return $this->toAuthUserData($user);
    }

    private function issueAuthPayload(int $userId): array
    {
        $user = $this->getActiveUserById($userId);

        if (!$user) {
            throw new RuntimeException('User account not available.');
        }

        $token = TokenService::generate([
            'sub' => (int) $user['id'],
            'role' => $user['role'],
            'token_version' => (int) $user['token_version'],
        ]);

        return [
            'token' => $token,
            'user' => $this->toAuthUserData($user),
        ];
    }

    private function toAuthUserData(array $user): array
    {
        return [
            'id' => (int) $user['id'],
            'name' => $user['name'],
            'first_name' => (string) ($user['first_name'] ?? ''),
            'middle_name' => $this->normalizeNullableString($user['middle_name'] ?? null),
            'last_name' => (string) ($user['last_name'] ?? ''),
            'email' => $user['email'],
            'role' => $user['role'],
            'status' => $user['status'],
            'reset_required' => (int) $user['reset_required'],
            'token_version' => (int) $user['token_version'],
        ];
    }

    private function resolveRegistrationRole(string $requesterRole, string $requestedRole): string
    {
        if ($requesterRole === 'guest') {
            if ($requestedRole !== '' && $requestedRole !== 'customer') {
                throw new RuntimeException('Public registration can only create customer accounts.', 403);
            }

            return 'customer';
        }

        if ($requesterRole === 'admin') {
            if ($requestedRole !== 'staff') {
                throw new RuntimeException('Admins can only create rider accounts through this flow.', 403);
            }

            return 'staff';
        }

        throw new RuntimeException('Forbidden.', 403);
    }

    public function assertPasswordStrength(string $password): void
    {
        if (!preg_match(self::PASSWORD_PATTERN, $password)) {
            throw new RuntimeException(
                'Password must be at least 8 characters and include uppercase, lowercase, and a special character.',
                422
            );
        }
    }

    public function requestEmailUpdateOtp(int $userId, string $newEmail): void
    {
        $normalizedEmail = strtolower(trim($newEmail));
        if ($normalizedEmail === '' || filter_var($normalizedEmail, FILTER_VALIDATE_EMAIL) === false) {
            throw new InvalidArgumentException('Invalid email address.', 422);
        }

        $currentUser = $this->getActiveUserById($userId);
        if (!$currentUser) {
            throw new RuntimeException('User not found.', 422);
        }

        if (strtolower(trim((string) $currentUser['email'])) === $normalizedEmail) {
            throw new RuntimeException('New email must be different from your current email.', 422);
        }

        $existingUser = $this->userModel->findByEmail($normalizedEmail);
        if ($existingUser) {
            throw new RuntimeException('This email is already registered to another account.', 409);
        }

        $this->requestOtpForPurpose($normalizedEmail, EmailOtp::PURPOSE_UPDATE_EMAIL);
    }

    public function updateEmailByOtp(int $userId, string $newEmail, string $otpCode): void
    {
        $normalizedEmail = strtolower(trim($newEmail));
        if ($normalizedEmail === '' || filter_var($normalizedEmail, FILTER_VALIDATE_EMAIL) === false) {
            throw new InvalidArgumentException('Invalid email address.', 422);
        }

        $normalizedOtpCode = trim($otpCode);
        if ($normalizedOtpCode === '') {
            throw new RuntimeException('OTP code is required.', 422);
        }

        $this->db->beginTransaction();

        try {
            $currentUser = $this->getActiveUserById($userId);
            if (!$currentUser) {
                throw new RuntimeException('User not found.', 422);
            }

            $existingUser = $this->userModel->findByEmail($normalizedEmail);
            if ($existingUser && (int) $existingUser['id'] !== $userId) {
                throw new RuntimeException('This email is already registered to another account.', 409);
            }

            $otpRow = $this->emailOtpModel->findByEmailForUpdate($normalizedEmail, EmailOtp::PURPOSE_UPDATE_EMAIL);
            $this->assertOtpState($otpRow, EmailOtp::PURPOSE_UPDATE_EMAIL);

            if (!password_verify($normalizedOtpCode, (string) $otpRow['code_hash'])) {
                $attempts = $this->emailOtpModel->incrementAttempts($normalizedEmail, EmailOtp::PURPOSE_UPDATE_EMAIL);
                $this->db->commit();

                if ($attempts >= self::OTP_MAX_ATTEMPTS) {
                    throw new RuntimeException('OTP verification attempts exceeded. Request a new OTP.', 422);
                }

                throw new RuntimeException('Invalid OTP code.', 422);
            }

            $updated = $this->userModel->updateEmail($userId, $normalizedEmail);
            if (!$updated) {
                throw new RuntimeException('Unable to update email.', 500);
            }

            $this->emailOtpModel->deleteByEmail($normalizedEmail, EmailOtp::PURPOSE_UPDATE_EMAIL);
            $this->db->commit();
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $error;
        }
    }

    private function normalizeContactNumber(mixed $contactNumber): ?string
    {
        $normalized = trim((string) $contactNumber);
        if ($normalized === '') {
            throw new RuntimeException('Contact number is required.', 422);
        }

        if (!preg_match('/^\d{11}$/', $normalized)) {
            throw new RuntimeException('Contact number must be exactly 11 digits.', 422);
        }

        return $normalized;
    }

    private function resolveRegistrationNameParts(array $data): array
    {
        $firstName = trim((string) ($data['first_name'] ?? ''));
        $middleName = $this->normalizeNullableString($data['middle_name'] ?? null);
        $lastName = trim((string) ($data['last_name'] ?? ''));

        if ($firstName !== '' && $lastName !== '') {
            return [
                'first_name' => $firstName,
                'middle_name' => $middleName,
                'last_name' => $lastName,
            ];
        }

        $fullName = trim((string) ($data['name'] ?? ''));
        if ($fullName === '') {
            throw new RuntimeException('Name is required.', 422);
        }

        return $this->splitFullName($fullName);
    }

    private function splitFullName(string $name): array
    {
        $parts = preg_split('/\s+/', trim($name)) ?: [];
        $parts = array_values(array_filter($parts, static fn(string $part): bool => $part !== ''));

        if (count($parts) < 2) {
            throw new RuntimeException('Name must include at least first name and last name.', 422);
        }

        $firstName = array_shift($parts);
        $lastName = array_pop($parts);
        $middleName = $parts !== [] ? implode(' ', $parts) : null;

        return [
            'first_name' => (string) $firstName,
            'middle_name' => $middleName,
            'last_name' => (string) $lastName,
        ];
    }

    private function composeFullName(array $nameParts): string
    {
        return trim(implode(' ', array_filter([
            trim((string) ($nameParts['first_name'] ?? '')),
            trim((string) ($nameParts['middle_name'] ?? '')),
            trim((string) ($nameParts['last_name'] ?? '')),
        ], static fn(string $part): bool => $part !== '')));
    }

    private function normalizeNullableString(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $normalized = trim((string) $value);
        return $normalized === '' ? null : $normalized;
    }

    private function requestOtpForPurpose(string $email, string $purpose): void
    {
        $now = $this->now();
        $existingOtp = $this->emailOtpModel->findByEmail($email, $purpose);
        if ($existingOtp && $this->secondsSince((string) $existingOtp['requested_at'], $now) < self::OTP_REQUEST_INTERVAL_SECONDS) {
            throw new RuntimeException('Please wait before requesting another OTP.', 429);
        }

        $otpCode = $this->generateOtpCode();
        $otpHash = password_hash($otpCode, PASSWORD_DEFAULT);

        $this->db->beginTransaction();

        try {
            $this->emailOtpModel->upsert(
                $email,
                $purpose,
                $otpHash,
                $now->modify('+' . self::OTP_EXPIRY_SECONDS . ' seconds')->format('Y-m-d H:i:s'),
                $now->format('Y-m-d H:i:s')
            );

            if ($purpose === EmailOtp::PURPOSE_REGISTER) {
                $this->mailer()->sendRegistrationOtp($email, $otpCode);
            } elseif ($purpose === EmailOtp::PURPOSE_UPDATE_EMAIL) {
                $this->mailer()->sendEmailUpdateOtp($email, $otpCode);
            } else {
                $this->mailer()->sendPasswordResetOtp($email, $otpCode);
            }

            $this->db->commit();
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }

            try {
                $this->emailOtpModel->deleteByEmail($email, $purpose);
            } catch (Throwable $cleanupError) {
                // Preserve original transport/storage failure.
            }

            throw $error;
        }
    }

    private function assertOtpState(?array $otpRow, string $purpose): void
    {
        if (!$otpRow) {
            throw new RuntimeException('Request a new OTP first.', 422);
        }

        if ((int) ($otpRow['attempts'] ?? 0) >= self::OTP_MAX_ATTEMPTS) {
            throw new RuntimeException('OTP verification attempts exceeded. Request a new OTP.', 422);
        }

        $now = $this->now();
        $expiresAt = DateTimeImmutable::createFromFormat('Y-m-d H:i:s', (string) $otpRow['expires_at'], $now->getTimezone());
        if (!$expiresAt || $expiresAt < $now) {
            $this->emailOtpModel->deleteByEmail((string) $otpRow['email'], $purpose);
            throw new RuntimeException('OTP has expired. Request a new OTP.', 422);
        }
    }

    private function generateOtpCode(): string
    {
        return str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    }

    private function now(): DateTimeImmutable
    {
        return new DateTimeImmutable('now');
    }

    private function secondsSince(string $timestamp, DateTimeImmutable $now): int
    {
        $dateTime = DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $timestamp, $now->getTimezone());
        if (!$dateTime) {
            return PHP_INT_MAX;
        }

        return max(0, $now->getTimestamp() - $dateTime->getTimestamp());
    }

    private function mailer(): MailServiceInterface
    {
        if (!$this->mailService instanceof MailServiceInterface) {
            $this->mailService = MailServiceFactory::create();
        }

        return $this->mailService;
    }
}
