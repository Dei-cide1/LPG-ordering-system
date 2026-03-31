<?php

declare(strict_types=1);

if (!function_exists('json_response')) {
    function json_response(int $statusCode, array $payload): void
    {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }
}

if (!function_exists('success_response')) {
    function success_response(array $data = [], string $message = 'OK', int $statusCode = 200): void
    {
        json_response($statusCode, [
            'status' => 'success',
            'message' => $message,
            'data' => $data,
        ]);
    }
}

if (!function_exists('error_response')) {
    function error_response(string $message, int $statusCode = 400, array $errors = []): void
    {
        json_response($statusCode, [
            'status' => 'error',
            'message' => $message,
            'data' => $errors === [] ? (object) [] : ['errors' => $errors],
        ]);
    }
}
