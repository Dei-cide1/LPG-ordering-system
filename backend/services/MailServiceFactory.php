<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/MailServiceInterface.php';
require_once __DIR__ . '/ResendMailService.php';
require_once __DIR__ . '/SmtpMailService.php';

class MailServiceFactory
{
    public static function create(): MailServiceInterface
    {
        load_env_file(null, true);

        $driver = strtolower(trim(env_value('MAIL_DRIVER', '')));
        if ($driver === 'resend') {
            return new ResendMailService();
        }

        if ($driver === 'smtp') {
            return new SmtpMailService();
        }

        if (trim(env_value('RESEND_API_KEY', '')) !== '') {
            return new ResendMailService();
        }

        if (trim(env_value('SMTP_HOST', '')) !== '') {
            return new SmtpMailService();
        }

        throw new RuntimeException('No mail transport is configured. Set MAIL_DRIVER plus provider credentials.');
    }
}
