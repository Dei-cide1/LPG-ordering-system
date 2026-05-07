<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/BrevoMailService.php';
require_once __DIR__ . '/MailServiceInterface.php';
require_once __DIR__ . '/SmtpMailService.php';

class MailServiceFactory
{
    public static function create(): MailServiceInterface
    {
        load_env_file(null, true);

        $driver = strtolower(trim(env_value('MAIL_DRIVER', '')));
        if ($driver === 'brevo') {
            return new BrevoMailService();
        }

        if ($driver === 'smtp' || $driver === '') {
            return new SmtpMailService();
        }

        throw new RuntimeException('Unsupported mail driver. Use MAIL_DRIVER=brevo or MAIL_DRIVER=smtp.');
    }
}
