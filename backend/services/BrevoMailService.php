<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/MailServiceInterface.php';
require_once __DIR__ . '/../helpers/email_template.php';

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
            generate_otp_email_html(
                'Account Verification',
                'Please use the verification code below to complete your registration process.',
                $code,
                'If you did not request this code, you can safely ignore this email.'
            )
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
            generate_otp_email_html(
                'Password Reset',
                'We received a request to reset your password. Use the verification code below to proceed.',
                $code,
                'If you did not request a password reset, you can safely ignore this email.'
            )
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
            generate_otp_email_html(
                'Email Address Update',
                'We received a request to update the email address associated with your account. Use the code below to verify this new email.',
                $code,
                'If you did not request this change, please secure your account immediately.'
            )
        );
    }

    private function sendTransactionalEmail(string $toEmail, string $subject, string $htmlContent): void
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
            'htmlContent' => $htmlContent,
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
