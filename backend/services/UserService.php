<?php

declare(strict_types=1);

require_once __DIR__ . '/../models/User.php';

class UserService
{
    private User $userModel;

    public function __construct()
    {
        $this->userModel = new User();
    }

    public function getProfile(int $userId): array
    {
        if ($userId <= 0) {
            throw new RuntimeException('Invalid user id.');
        }

        $user = $this->userModel->findById($userId);
        if (!$user) {
            throw new RuntimeException('User not found.');
        }

        return $this->toProfile($user);
    }

    public function updateProfile(int $userId, array $data): array
    {
        if ($userId <= 0) {
            throw new RuntimeException('Invalid user id.');
        }

        $user = $this->userModel->findById($userId);
        if (!$user) {
            throw new RuntimeException('User not found.');
        }

        $nameParts = $this->resolveNameParts($data, $user);

        $contactNumber = array_key_exists('contact_number', $data)
            ? $this->normalizeNullableString($data['contact_number'])
            : $this->normalizeNullableString($user['contact_number'] ?? null);

        $updated = $this->userModel->updateProfile(
            $userId,
            $nameParts['first_name'],
            $nameParts['middle_name'],
            $nameParts['last_name'],
            $contactNumber
        );
        if (
            !$updated
            && $nameParts['first_name'] === (string) ($user['first_name'] ?? '')
            && $nameParts['middle_name'] === $this->normalizeNullableString($user['middle_name'] ?? null)
            && $nameParts['last_name'] === (string) ($user['last_name'] ?? '')
            && $contactNumber === $this->normalizeNullableString($user['contact_number'] ?? null)
        ) {
            return $this->toProfile($user);
        }

        $refetched = $this->userModel->findById($userId);
        if (!$refetched) {
            throw new RuntimeException('Unable to load updated profile.');
        }

        return $this->toProfile($refetched);
    }

    public function changePassword(int $userId, string $currentPassword, string $newPassword): void
    {
        if ($userId <= 0) {
            throw new RuntimeException('Invalid user id.');
        }

        $user = $this->userModel->findByIdWithPassword($userId);
        if (!$user) {
            throw new RuntimeException('User not found.');
        }

        if (!password_verify($currentPassword, (string) $user['password'])) {
            throw new RuntimeException('Current password is incorrect.');
        }

        if (strlen($newPassword) < 8) {
            throw new RuntimeException('New password must be at least 8 characters.');
        }

        if (password_verify($newPassword, (string) $user['password'])) {
            throw new RuntimeException('New password must be different from the current password.');
        }

        $passwordHash = password_hash($newPassword, PASSWORD_DEFAULT);
        $updated = $this->userModel->updatePasswordAndInvalidateSessions($userId, $passwordHash);
        if (!$updated) {
            throw new RuntimeException('Unable to update password.');
        }
    }

    private function toProfile(array $user): array
    {
        return [
            'id' => (int) $user['id'],
            'name' => (string) $user['name'],
            'first_name' => (string) ($user['first_name'] ?? ''),
            'middle_name' => $this->normalizeNullableString($user['middle_name'] ?? null),
            'last_name' => (string) ($user['last_name'] ?? ''),
            'email' => (string) $user['email'],
            'contact_number' => $this->normalizeNullableString($user['contact_number'] ?? null),
            'role' => (string) $user['role'],
        ];
    }

    private function resolveNameParts(array $data, array $existingUser): array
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
            $fullName = trim((string) ($existingUser['name'] ?? ''));
        }

        if ($fullName === '') {
            throw new RuntimeException('Name is required.');
        }

        return $this->splitFullName($fullName);
    }

    private function splitFullName(string $name): array
    {
        $parts = preg_split('/\s+/', trim($name)) ?: [];
        $parts = array_values(array_filter($parts, static fn(string $part): bool => $part !== ''));

        if (count($parts) < 2) {
            throw new RuntimeException('Name must include at least first name and last name.');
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

    private function normalizeNullableString(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $normalized = trim((string) $value);
        return $normalized === '' ? null : $normalized;
    }
}
