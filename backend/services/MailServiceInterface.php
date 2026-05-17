<?php

declare(strict_types=1);

interface MailServiceInterface
{
    public function sendRegistrationOtp(string $email, string $code): void;

    public function sendPasswordResetOtp(string $email, string $code): void;

    public function sendEmailUpdateOtp(string $email, string $code): void;
}
