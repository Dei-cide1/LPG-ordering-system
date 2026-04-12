<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../models/PasswordReset.php';
require_once __DIR__ . '/../models/User.php';
require_once __DIR__ . '/LogService.php';
require_once __DIR__ . '/TokenService.php';

class AuthService
{
    private PDO $db;
    private LogService $logService;
    private PasswordReset $passwordResetModel;
    private User $userModel;

    public function __construct()
    {
        $this->db = Database::getConnection();
        $this->logService = new LogService();
        $this->passwordResetModel = new PasswordReset();
        $this->userModel = new User();
    }

    public function register(array $data): array
    {
        $requestedRole = trim((string) ($data['role'] ?? 'customer'));
        if (!in_array($requestedRole, ['customer', 'staff', 'admin'], true)) {
            throw new RuntimeException('Invalid role.');
        }

        $password = (string) ($data['password'] ?? '');
        if (strlen($password) < 8) {
            throw new RuntimeException('Password must be at least 8 characters.');
        }

        $email = strtolower((string) $data['email']);
        $existingUser = $this->userModel->findByEmail($email);
        if ($existingUser) {
            throw new RuntimeException('Email is already registered.');
        }

        $passwordHash = password_hash($password, PASSWORD_DEFAULT);
        $userId = $this->userModel->createUser([
            'name' => $data['name'],
            'email' => $email,
            'password' => $passwordHash,
            'role' => $requestedRole === 'admin' ? 'customer' : $requestedRole,
            'contact_number' => $data['contact_number'] ?? null,
            'availability' => 'Unavailable',
            'reset_required' => 0,
            'token_version' => 0,
            'status' => 'active',
        ]);

        return $this->issueAuthPayload($userId);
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

    public function requestPasswordReset(int $userId): int
    {
        $requestId = $this->passwordResetModel->createPending($userId);
        $this->logService->logPasswordResetAction(
            $userId,
            'PASSWORD_RESET_REQUESTED',
            'Password reset request #' . $requestId . ' was created.'
        );

        return $requestId;
    }

    public function requestPasswordResetByEmail(string $email): ?int
    {
        $user = $this->userModel->findByEmail(strtolower($email));
        if (!$user) {
            return null;
        }

        return $this->requestPasswordReset((int) $user['id']);
    }

    public function resetPasswordByRequest(int $requestId, string $newPassword): void
    {
        $this->db->beginTransaction();

        try {
            $request = $this->passwordResetModel->findByIdForUpdate($requestId);

            if (!$request) {
                throw new RuntimeException('Password reset request not found.');
            }

            if ($request['status'] !== 'Approved') {
                throw new RuntimeException('Password reset request is not approved yet.');
            }

            $passwordHash = password_hash($newPassword, PASSWORD_DEFAULT);
            $userUpdated = $this->userModel->updatePasswordAndInvalidateSessions((int) $request['user_id'], $passwordHash);
            if (!$userUpdated) {
                throw new RuntimeException('Unable to update user password.');
            }

            $requestUpdated = $this->passwordResetModel->updateStatus($requestId, 'Rejected');
            if (!$requestUpdated) {
                throw new RuntimeException('Unable to finalize reset request.');
            }

            $this->logService->logPasswordResetAction(
                (int) $request['user_id'],
                'PASSWORD_RESET_COMPLETED',
                'Password reset completed using request #' . $requestId . '.'
            );

            $this->db->commit();
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }

            throw $e;
        }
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
            'email' => $user['email'],
            'role' => $user['role'],
            'status' => $user['status'],
            'reset_required' => (int) $user['reset_required'],
            'token_version' => (int) $user['token_version'],
        ];
    }
}
