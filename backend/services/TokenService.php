<?php

declare(strict_types=1);

require_once __DIR__ . '/../helpers/constants.php';
require_once __DIR__ . '/SettingsService.php';

class TokenService
{
    public static function generate(array $claims): string
    {
        $issuedAt = time();
        $payload = array_merge($claims, [
            'iss' => self::issuer(),
            'iat' => $issuedAt,
            'exp' => $issuedAt + self::ttlSeconds(),
        ]);

        $header = ['alg' => 'HS256', 'typ' => 'JWT'];

        $encodedHeader = self::base64UrlEncode(json_encode($header, JSON_UNESCAPED_SLASHES));
        $encodedPayload = self::base64UrlEncode(json_encode($payload, JSON_UNESCAPED_SLASHES));
        $signature = hash_hmac('sha256', $encodedHeader . '.' . $encodedPayload, self::secret(), true);

        return $encodedHeader . '.' . $encodedPayload . '.' . self::base64UrlEncode($signature);
    }

    public static function verify(string $jwt): ?array
    {
        $parts = explode('.', $jwt);

        if (count($parts) !== 3) {
            return null;
        }

        [$encodedHeader, $encodedPayload, $encodedSignature] = $parts;
        $signature = self::base64UrlDecode($encodedSignature);

        if ($signature === false) {
            return null;
        }

        $expected = hash_hmac('sha256', $encodedHeader . '.' . $encodedPayload, self::secret(), true);

        if (!hash_equals($expected, $signature)) {
            return null;
        }

        $payloadJson = self::base64UrlDecode($encodedPayload);

        if ($payloadJson === false) {
            return null;
        }

        $payload = json_decode($payloadJson, true);

        if (!is_array($payload)) {
            return null;
        }

        if (($payload['exp'] ?? 0) < time()) {
            return null;
        }

        return $payload;
    }

    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $data)
    {
        $remainder = strlen($data) % 4;

        if ($remainder > 0) {
            $data .= str_repeat('=', 4 - $remainder);
        }

        return base64_decode(strtr($data, '-_', '+/'), true);
    }

    private static function secret(): string
    {
        load_env_file(null, true);
        return env_value('JWT_SECRET', defined('JWT_SECRET') ? (string) JWT_SECRET : 'replace-this-secret-in-production');
    }

    private static function issuer(): string
    {
        load_env_file(null, true);
        return env_value('JWT_ISSUER', defined('JWT_ISSUER') ? (string) JWT_ISSUER : 'aj-trading-system');
    }

    private static function ttlSeconds(): int
    {
        try {
            $settingsService = new SettingsService();
            return $settingsService->getSessionTimeoutSeconds();
        } catch (Throwable $error) {
            load_env_file(null, true);
            return (int) env_value('JWT_TTL_SECONDS', defined('JWT_TTL_SECONDS') ? (string) JWT_TTL_SECONDS : '86400');
        }
    }
}
