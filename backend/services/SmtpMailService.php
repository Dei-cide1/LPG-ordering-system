<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/MailServiceInterface.php';
require_once __DIR__ . '/../helpers/email_template.php';

class SmtpMailService implements MailServiceInterface
{
    private string $host;
    private int $port;
    private string $username;
    private string $password;
    private string $fromEmail;
    private string $fromName;
    private string $encryption;
    /** @var resource|null */
    private $socket = null;

    public function __construct()
    {
        load_env_file();

        $this->host = trim(env_value('SMTP_HOST', ''));
        $this->port = (int) env_value('SMTP_PORT', '0');
        $this->username = trim(env_value('SMTP_USERNAME', ''));
        $this->password = env_value('SMTP_PASSWORD', '');
        $this->fromEmail = trim(env_value('SMTP_FROM_EMAIL', $this->username));
        $this->fromName = trim(env_value('SMTP_FROM_NAME', 'AJ Trading LPG'));
        $this->encryption = strtolower(trim(env_value('SMTP_ENCRYPTION', 'tls')));

        if ($this->host === '' || $this->port <= 0 || $this->fromEmail === '') {
            throw new RuntimeException('SMTP is not fully configured.');
        }

        if (!in_array($this->encryption, ['ssl', 'tls', 'none'], true)) {
            throw new RuntimeException('SMTP encryption must be ssl, tls, or none.');
        }

        if (($this->username === '') !== ($this->password === '')) {
            throw new RuntimeException('SMTP username and password must both be set, or both be empty.');
        }
    }

    public function sendRegistrationOtp(string $email, string $code): void
    {
        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            throw new RuntimeException('Unable to send email to an invalid address.');
        }

        $subject = 'Your AJ Trading LPG verification code';
        $body = generate_otp_email_html(
            'Account Verification',
            'Please use the verification code below to complete your registration process.',
            $code,
            'If you did not request this code, you can safely ignore this email.'
        );

        $this->send($email, $subject, $body);
    }

    public function sendPasswordResetOtp(string $email, string $code): void
    {
        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            throw new RuntimeException('Unable to send email to an invalid address.');
        }

        $subject = 'Your AJ Trading LPG password reset code';
        $body = generate_otp_email_html(
            'Password Reset',
            'We received a request to reset your password. Use the verification code below to proceed.',
            $code,
            'If you did not request a password reset, you can safely ignore this email.'
        );

        $this->send($email, $subject, $body);
    }

    public function sendEmailUpdateOtp(string $email, string $code): void
    {
        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            throw new RuntimeException('Unable to send email to an invalid address.');
        }

        $subject = 'Your AJ Trading LPG email update code';
        $body = generate_otp_email_html(
            'Email Address Update',
            'We received a request to update the email address associated with your account. Use the code below to verify this new email.',
            $code,
            'If you did not request this change, please secure your account immediately.'
        );

        $this->send($email, $subject, $body);
    }

    public function send(string $toEmail, string $subject, string $htmlBody): void
    {
        $this->connect();

        try {
            $this->command('EHLO localhost', [250]);

            if ($this->encryption === 'tls') {
                $this->command('STARTTLS', [220]);
                $cryptoEnabled = stream_socket_enable_crypto($this->socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT);
                if ($cryptoEnabled !== true) {
                    throw new RuntimeException('Unable to secure SMTP connection.');
                }

                $this->command('EHLO localhost', [250]);
            }

            if ($this->username !== '' || $this->password !== '') {
                $this->command('AUTH LOGIN', [334]);
                $this->command(base64_encode($this->username), [334]);
                $this->command(base64_encode($this->password), [235]);
            }
            $this->command('MAIL FROM:<' . $this->fromEmail . '>', [250]);
            $this->command('RCPT TO:<' . $toEmail . '>', [250, 251]);
            $this->command('DATA', [354]);

            $headers = [
                'Date: ' . date(DATE_RFC2822),
                'From: ' . $this->formatAddress($this->fromName, $this->fromEmail),
                'To: ' . $this->formatAddress('', $toEmail),
                'Subject: ' . $subject,
                'MIME-Version: 1.0',
                'Content-Type: text/html; charset=UTF-8',
                'Content-Transfer-Encoding: 8bit',
            ];

            $message = implode("\r\n", $headers) . "\r\n\r\n" . $this->normalizeBody($htmlBody) . "\r\n.";
            $this->command($message, [250], false);
            $this->command('QUIT', [221]);
        } catch (Throwable $error) {
            $this->close();
            throw $error;
        }

        $this->close();
    }

    private function connect(): void
    {
        if (is_resource($this->socket)) {
            return;
        }

        $transport = $this->encryption === 'ssl'
            ? 'ssl://' . $this->host
            : $this->host;

        $socket = @stream_socket_client(
            $transport . ':' . $this->port,
            $errorNumber,
            $errorMessage,
            20,
            STREAM_CLIENT_CONNECT
        );

        if (!is_resource($socket)) {
            throw new RuntimeException('Unable to connect to SMTP server: ' . $errorMessage);
        }

        stream_set_timeout($socket, 20);
        $this->socket = $socket;
        $this->readResponse([220]);
    }

    private function command(string $command, array $expectedCodes, bool $appendLineBreak = true): void
    {
        if (!is_resource($this->socket)) {
            throw new RuntimeException('SMTP connection is not available.');
        }

        $payload = $appendLineBreak ? $command . "\r\n" : $command . "\r\n";
        $written = fwrite($this->socket, $payload);
        if ($written === false) {
            throw new RuntimeException('Unable to write to SMTP server.');
        }

        $this->readResponse($expectedCodes);
    }

    private function readResponse(array $expectedCodes): void
    {
        if (!is_resource($this->socket)) {
            throw new RuntimeException('SMTP connection is not available.');
        }

        $response = '';
        while (($line = fgets($this->socket, 515)) !== false) {
            $response .= $line;
            if (strlen($line) >= 4 && $line[3] === ' ') {
                break;
            }
        }

        if ($response === '') {
            throw new RuntimeException('Empty SMTP response.');
        }

        $code = (int) substr($response, 0, 3);
        if (!in_array($code, $expectedCodes, true)) {
            throw new RuntimeException('SMTP command failed: ' . trim($response));
        }
    }

    private function normalizeBody(string $plainTextBody): string
    {
        $normalized = str_replace(["\r\n", "\r"], "\n", $plainTextBody);
        $normalized = preg_replace('/^\./m', '..', $normalized);
        return str_replace("\n", "\r\n", (string) $normalized);
    }

    private function formatAddress(string $name, string $email): string
    {
        if ($name === '') {
            return '<' . $email . '>';
        }

        return sprintf('"%s" <%s>', addcslashes($name, '"\\'), $email);
    }

    private function close(): void
    {
        if (is_resource($this->socket)) {
            fclose($this->socket);
        }

        $this->socket = null;
    }
}
