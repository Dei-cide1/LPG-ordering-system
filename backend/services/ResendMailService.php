<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/MailServiceInterface.php';

class ResendMailService implements MailServiceInterface
{
    private const API_URL = 'https://api.resend.com/emails';

    private string $apiKey;
    private string $fromEmail;
    private string $fromName;

    public function __construct()
    {
        load_env_file(null, true);

        $this->apiKey = trim(env_value('RESEND_API_KEY', ''));
        $this->fromEmail = trim(env_value('RESEND_FROM_EMAIL', ''));
        $this->fromName = trim(env_value('RESEND_FROM_NAME', 'AJ Trading LPG'));

        if ($this->apiKey === '' || $this->fromEmail === '') {
            throw new RuntimeException('Resend is not fully configured.');
        }
    }

    public function sendRegistrationOtp(string $email, string $code): void
    {
        $this->assertValidRecipient($email);

        $this->send($email, 'Your AJ Trading LPG verification code', implode("\n", [
            'Your AJ Trading LPG verification code is: ' . $code,
            '',
            'This code expires in 5 minutes.',
            'If you did not request this code, you can ignore this email.',
        ]));
    }

    public function sendPasswordResetOtp(string $email, string $code): void
    {
        $this->assertValidRecipient($email);

        $this->send($email, 'Your AJ Trading LPG password reset code', implode("\n", [
            'Your AJ Trading LPG password reset code is: ' . $code,
            '',
            'This code expires in 5 minutes.',
            'If you did not request a password reset, you can ignore this email.',
        ]));
    }

    private function send(string $toEmail, string $subject, string $plainTextBody): void
    {
        $payload = json_encode([
            'from' => $this->formatSender(),
            'to' => [$toEmail],
            'subject' => $subject,
            'text' => $plainTextBody,
        ], JSON_THROW_ON_ERROR);

        $context = stream_context_create([
            'http' => [
                'method' => 'POST',
                'header' => implode("\r\n", [
                    'Content-Type: application/json',
                    'Authorization: Bearer ' . $this->apiKey,
                ]),
                'content' => $payload,
                'ignore_errors' => true,
                'timeout' => 20,
            ],
        ]);

        $response = @file_get_contents(self::API_URL, false, $context);
        $statusCode = $this->extractStatusCode($http_response_header ?? []);

        if ($statusCode < 200 || $statusCode >= 300) {
            $message = 'Resend API request failed.';
            $decoded = is_string($response) ? json_decode($response, true) : null;
            if (is_array($decoded) && isset($decoded['message']) && is_string($decoded['message'])) {
                $message = $decoded['message'];
            }

            throw new RuntimeException($message);
        }
    }

    private function formatSender(): string
    {
        if ($this->fromName === '') {
            return $this->fromEmail;
        }

        return sprintf('%s <%s>', $this->fromName, $this->fromEmail);
    }

    private function assertValidRecipient(string $email): void
    {
        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            throw new RuntimeException('Unable to send email to an invalid address.');
        }
    }

    private function extractStatusCode(array $headers): int
    {
        foreach ($headers as $header) {
            if (preg_match('#^HTTP/\\S+\\s+(\\d{3})#', $header, $matches) === 1) {
                return (int) $matches[1];
            }
        }

        return 0;
    }
}
