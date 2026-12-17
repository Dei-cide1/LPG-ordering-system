<?php

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../models/User.php';
require_once __DIR__ . '/../models/EmailOtp.php';

$action = $argv[1] ?? '';
$email = strtolower(trim($argv[2] ?? ''));
if ($argc !== 3 || !in_array($action, ['create-admin', 'rotate-password'], true)
    || strlen($email) > 100 || !filter_var($email, FILTER_VALIDATE_EMAIL)
) {
    fwrite(STDERR, "Usage: php manage-account.php create-admin|rotate-password EMAIL (password via stdin)\n");
    exit(1);
}

$line = fgets(STDIN, 76);
$password = $line === false ? '' : rtrim($line, "\r\n");
if (strlen($password) < 16 || strlen($password) > 72 || str_contains($password, "\0")) {
    fwrite(STDERR, "Supply a unique password of 16 to 72 bytes on stdin.\n");
    exit(1);
}

$db = null;
try {
    $hash = password_hash($password, PASSWORD_DEFAULT);
    $users = new User();
    $account = $users->findByEmail($email);

    if ($action === 'create-admin') {
        if ($account !== null) {
            fwrite(STDERR, "An account with this email already exists.\n");
            exit(1);
        }
        $users->createUser([
            'first_name' => 'System',
            'last_name' => 'Admin',
            'email' => $email,
            'password' => $hash,
            'role' => 'admin',
        ]);
        fwrite(STDOUT, "Admin account created.\n");
    } else {
        if ($account === null) {
            fwrite(STDERR, "No account found for this email.\n");
            exit(1);
        }
        $db = Database::getConnection();
        $db->beginTransaction();
        $otps = new EmailOtp();
        $otps->deleteByEmail($email, EmailOtp::PURPOSE_RESET);
        $otps->deleteByEmail($email, EmailOtp::PURPOSE_UPDATE_EMAIL);
        if (!$users->updatePasswordAndInvalidateSessions((int) $account['id'], $hash)) {
            throw new RuntimeException('Password update failed.');
        }
        $db->commit();
        fwrite(STDOUT, "Password rotated and existing sessions revoked.\n");
    }
} catch (Throwable $error) {
    if ($db !== null && $db->inTransaction()) {
        $db->rollBack();
    }
    fwrite(STDERR, "Account update failed. Verify the database connection and account, then retry.\n");
    exit(1);
}
