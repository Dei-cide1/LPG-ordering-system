<?php

declare(strict_types=1);

function json_response(int $statusCode, array $payload): void
{
    throw new RuntimeException(
        ($payload['message'] ?? 'Request failed.') . ' [HTTP ' . $statusCode . ']',
        $statusCode
    );
}

function error_response(string $message, int $statusCode = 400, array $errors = []): void
{
    json_response($statusCode, [
        'status' => 'error',
        'message' => $message,
        'data' => $errors,
    ]);
}

require_once __DIR__ . '/../backend/helpers/constants.php';
require_once __DIR__ . '/../backend/helpers/utils.php';
require_once __DIR__ . '/../backend/middleware/validation.php';

function assert_true(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

function assert_same(mixed $expected, mixed $actual, string $message): void
{
    if ($expected !== $actual) {
        throw new RuntimeException($message . ' Expected: ' . var_export($expected, true) . ' Actual: ' . var_export($actual, true));
    }
}

function expect_runtime_exception(callable $callback, string $expectedMessageFragment, int $expectedStatus = 422): void
{
    try {
        $callback();
    } catch (Throwable $e) {
        assert_true(
            stripos($e->getMessage(), $expectedMessageFragment) !== false,
            'Unexpected exception message: ' . $e->getMessage()
        );
        assert_same($expectedStatus, $e->getCode(), 'Unexpected exception status code.');
        return;
    }

    throw new RuntimeException('Expected exception containing: ' . $expectedMessageFragment);
}

function reset_server_state(): void
{
    $_SERVER['CONTENT_LENGTH'] = '';
    $_SERVER['QUERY_STRING'] = '';
}

function test_sanitize_int_rejects_malformed_values(): void
{
    expect_runtime_exception(
        static fn() => sanitize_int_input('12abc'),
        'Invalid integer input'
    );
}

function test_sanitize_float_rejects_malformed_values(): void
{
    expect_runtime_exception(
        static fn() => sanitize_float_input('12.4.5'),
        'Invalid numeric input'
    );
}

function test_sanitize_bool_rejects_malformed_values(): void
{
    expect_runtime_exception(
        static fn() => sanitize_bool_input('maybe'),
        'Invalid boolean input'
    );
}

function test_sanitize_string_rejects_arrays_and_oversized_text(): void
{
    expect_runtime_exception(
        static fn() => sanitize_string(['bad' => 'value']),
        'Invalid text input'
    );

    expect_runtime_exception(
        static fn() => sanitize_string(str_repeat('a', MAX_INPUT_STRING_LENGTH + 1)),
        'Text input is too long'
    );
}

function test_sanitize_string_rejects_malformed_utf8(): void
{
    $malformed = "\xC3\x28";

    expect_runtime_exception(
        static fn() => sanitize_string($malformed),
        'malformed text'
    );
}

function test_validate_decoded_input_shape_rejects_oversized_payload_members(): void
{
    expect_runtime_exception(
        static fn() => validate_decoded_input_shape(array_fill(0, MAX_INPUT_ARRAY_ITEMS + 1, 'x')),
        'too many items'
    );

    expect_runtime_exception(
        static fn() => validate_decoded_input_shape(['note' => str_repeat('a', MAX_INPUT_STRING_LENGTH + 1)]),
        'oversized text field'
    );
}

function test_request_size_limits_reject_large_content_length_and_query_string(): void
{
    $_SERVER['CONTENT_LENGTH'] = (string) (REQUEST_BODY_MAX_BYTES + 1);
    expect_runtime_exception(
        static fn() => assert_request_size_limits(),
        'Request body is too large',
        413
    );

    reset_server_state();
    $_SERVER['QUERY_STRING'] = str_repeat('a', QUERY_STRING_MAX_BYTES + 1);
    expect_runtime_exception(
        static fn() => assert_request_size_limits(),
        'Query string is too large',
        414
    );
}

$tests = [
    'sanitize_int_rejects_malformed_values' => 'test_sanitize_int_rejects_malformed_values',
    'sanitize_float_rejects_malformed_values' => 'test_sanitize_float_rejects_malformed_values',
    'sanitize_bool_rejects_malformed_values' => 'test_sanitize_bool_rejects_malformed_values',
    'sanitize_string_rejects_arrays_and_oversized_text' => 'test_sanitize_string_rejects_arrays_and_oversized_text',
    'sanitize_string_rejects_malformed_utf8' => 'test_sanitize_string_rejects_malformed_utf8',
    'validate_decoded_input_shape_rejects_oversized_payload_members' => 'test_validate_decoded_input_shape_rejects_oversized_payload_members',
    'request_size_limits_reject_large_content_length_and_query_string' => 'test_request_size_limits_reject_large_content_length_and_query_string',
];

$failures = [];
foreach ($tests as $name => $test) {
    reset_server_state();

    try {
        $test();
        echo "[PASS] {$name}\n";
    } catch (Throwable $e) {
        $failures[] = $name . ': ' . $e->getMessage();
        echo "[FAIL] {$name}: {$e->getMessage()}\n";
    }
}

if ($failures !== []) {
    exit(1);
}

echo "All input boundary tests passed.\n";
