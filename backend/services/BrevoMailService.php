<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/MailServiceInterface.php';

class BrevoMailService implements MailServiceInterface
{
    private const API_URL = 'https://api.brevo.com/v3/smtp/email';

    private string $apiKey;
    private string $fromEmail;
    private string $fromName;

    public function __construct()
    {
        load_env_file();

        $this->apiKey = trim(env_value('BREVO_API_KEY', ''));
        $this->fromEmail = trim(env_value('BREVO_FROM_EMAIL', ''));
        $this->fromName = trim(env_value('BREVO_FROM_NAME', 'AJ Trading LPG'));

        if ($this->apiKey === '' || $this->fromEmail === '') {
            throw new RuntimeException('Brevo is not fully configured.');
        }
    }

    public function sendRegistrationOtp(string $email, string $code): void
    {
        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            throw new RuntimeException('Unable to send email to an invalid address.');
        }

        $this->sendTransactionalEmail(
            $email,
            'Your AJ Trading LPG verification code',
            implode("\n", [
                'Your AJ Trading LPG verification code is: ' . $code,
                '',
                'This code expires in 5 minutes.',
                'If you did not request this code, you can ignore this email.',
            ])
        );
    }

    public function sendPasswordResetOtp(string $email, string $code): void
    {
        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            throw new RuntimeException('Unable to send email to an invalid address.');
        }

        $this->sendTransactionalEmail(
            $email,
            'Your AJ Trading LPG password reset code',
            implode("\n", [
                'Your AJ Trading LPG password reset code is: ' . $code,
                '',
                'This code expires in 5 minutes.',
                'If you did not request a password reset, you can ignore this email.',
            ])
        );
    }

    public function sendEmailUpdateOtp(string $email, string $code): void
    {
        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            throw new RuntimeException('Unable to send email to an invalid address.');
        }

        $this->sendTransactionalEmail(
            $email,
            'Your AJ Trading LPG email update code',
            implode("\n", [
                'Your AJ Trading LPG email update verification code is: ' . $code,
                '',
                'This code expires in 5 minutes.',
                'If you did not request an email update, please secure your account.',
            ])
        );
    }

    private function sendTransactionalEmail(string $toEmail, string $subject, string $textContent): void
    {
        $payload = [
            'sender' => [
                'email' => $this->fromEmail,
                'name' => $this->fromName,
            ],
            'to' => [[
                'email' => $toEmail,
            ]],
            'subject' => $subject,
            'textContent' => $textContent,
        ];

        $ch = curl_init(self::API_URL);
        if ($ch === false) {
            throw new RuntimeException('Unable to initialize Brevo request.');
        }

        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_HTTPHEADER => [
                'accept: application/json',
                'content-type: application/json',
                'api-key: ' . $this->apiKey,
            ],
            CURLOPT_POSTFIELDS => json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
        ]);

        $responseBody = curl_exec($ch);
        $curlError = curl_error($ch);
        $statusCode = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);

        if ($responseBody === false) {
            throw new RuntimeException('Brevo API request failed: ' . $curlError);
        }

        if ($statusCode < 200 || $statusCode >= 300) {
            $message = 'Brevo API request failed.';
            $decoded = json_decode((string) $responseBody, true);
            if (is_array($decoded) && isset($decoded['message']) && is_string($decoded['message'])) {
                $message = 'Brevo API request failed: ' . $decoded['message'];
            }

            throw new RuntimeException($message);
        }
    }
}
