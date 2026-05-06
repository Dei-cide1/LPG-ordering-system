<?php

declare(strict_types=1);

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/ProductImageStorageInterface.php';

class CloudinaryProductImageStorage implements ProductImageStorageInterface
{
    private string $cloudName;
    private string $apiKey;
    private string $apiSecret;
    private string $folder;

    public function __construct()
    {
        load_env_file(null, true);

        $this->cloudName = trim(env_value('CLOUDINARY_CLOUD_NAME', ''));
        $this->apiKey = trim(env_value('CLOUDINARY_API_KEY', ''));
        $this->apiSecret = trim(env_value('CLOUDINARY_API_SECRET', ''));
        $this->folder = trim(env_value('CLOUDINARY_FOLDER', 'lpg-ordering-system/products'));

        if ($this->cloudName === '' || $this->apiKey === '' || $this->apiSecret === '') {
            throw new RuntimeException('Cloudinary is not fully configured.');
        }
    }

    public function store(int $productId, array $file, ?string $previousImageUrl = null): string
    {
        $tmpName = (string) ($file['tmp_name'] ?? '');
        if ($tmpName === '' || !is_uploaded_file($tmpName)) {
            throw new RuntimeException('Invalid uploaded file.');
        }

        $timestamp = (string) time();
        $folder = trim($this->folder, '/');
        $publicId = sprintf('product-%d-%s', $productId, bin2hex(random_bytes(8)));
        $signatureBase = sprintf('folder=%s&public_id=%s&timestamp=%s%s', $folder, $publicId, $timestamp, $this->apiSecret);
        $signature = sha1($signatureBase);
        $boundary = '--------------------------' . bin2hex(random_bytes(12));
        $lineBreak = "\r\n";

        $bodyParts = [];
        $bodyParts[] = $this->buildTextPart($boundary, 'folder', $folder);
        $bodyParts[] = $this->buildTextPart($boundary, 'public_id', $publicId);
        $bodyParts[] = $this->buildTextPart($boundary, 'timestamp', $timestamp);
        $bodyParts[] = $this->buildTextPart($boundary, 'api_key', $this->apiKey);
        $bodyParts[] = $this->buildTextPart($boundary, 'signature', $signature);
        $bodyParts[] = $this->buildFilePart($boundary, 'file', $tmpName, (string) ($file['name'] ?? 'upload.bin'));
        $bodyParts[] = '--' . $boundary . '--' . $lineBreak;
        $body = implode('', $bodyParts);

        $url = sprintf('https://api.cloudinary.com/v1_1/%s/image/upload', rawurlencode($this->cloudName));
        $context = stream_context_create([
            'http' => [
                'method' => 'POST',
                'header' => implode($lineBreak, [
                    'Content-Type: multipart/form-data; boundary=' . $boundary,
                    'Content-Length: ' . strlen($body),
                ]),
                'content' => $body,
                'ignore_errors' => true,
                'timeout' => 30,
            ],
        ]);

        $response = @file_get_contents($url, false, $context);
        $statusCode = $this->extractStatusCode($http_response_header ?? []);
        $payload = is_string($response) ? json_decode($response, true) : null;

        if ($statusCode < 200 || $statusCode >= 300 || !is_array($payload)) {
            $message = 'Cloudinary upload failed.';
            if (is_array($payload) && isset($payload['error']['message']) && is_string($payload['error']['message'])) {
                $message = $payload['error']['message'];
            }

            throw new RuntimeException($message);
        }

        $secureUrl = trim((string) ($payload['secure_url'] ?? ''));
        if ($secureUrl === '') {
            throw new RuntimeException('Cloudinary did not return an image URL.');
        }

        return $secureUrl;
    }

    private function buildTextPart(string $boundary, string $name, string $value): string
    {
        return implode("\r\n", [
            '--' . $boundary,
            sprintf('Content-Disposition: form-data; name="%s"', $name),
            '',
            $value,
            '',
        ]);
    }

    private function buildFilePart(string $boundary, string $fieldName, string $tmpName, string $originalName): string
    {
        $mimeType = $this->detectMimeType($tmpName);
        $safeFileName = preg_replace('/[^A-Za-z0-9._-]/', '-', basename($originalName)) ?: 'upload.bin';
        $content = file_get_contents($tmpName);
        if ($content === false) {
            throw new RuntimeException('Unable to read uploaded image.');
        }

        return implode("\r\n", [
            '--' . $boundary,
            sprintf('Content-Disposition: form-data; name="%s"; filename="%s"', $fieldName, $safeFileName),
            'Content-Type: ' . ($mimeType !== '' ? $mimeType : 'application/octet-stream'),
            '',
            $content,
            '',
        ]);
    }

    private function detectMimeType(string $path): string
    {
        if (function_exists('finfo_open')) {
            $finfo = finfo_open(FILEINFO_MIME_TYPE);
            if ($finfo !== false) {
                $mimeType = finfo_file($finfo, $path);
                finfo_close($finfo);
                if (is_string($mimeType) && $mimeType !== '') {
                    return $mimeType;
                }
            }
        }

        return '';
    }

    /**
     * @param string[] $headers
     */
    private function extractStatusCode(array $headers): int
    {
        foreach ($headers as $header) {
            if (preg_match('#^HTTP/\S+\s+(\d{3})#', $header, $matches) === 1) {
                return (int) $matches[1];
            }
        }

        return 0;
    }
}
