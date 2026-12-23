<?php
declare(strict_types=1);

namespace Slip2Go;

use InvalidArgumentException;
use RuntimeException;

require_once __DIR__ . '/../src/Connect.php';
require_once __DIR__ . '/../src/Simulation.php';

function same(mixed $expected, mixed $actual, string $label): void
{
    if ($actual !== $expected) {
        throw new RuntimeException("Failed: $label");
    }
}

function rejects(callable $call, string $label): void
{
    try {
        $call();
    } catch (InvalidArgumentException) {
        return;
    }
    throw new RuntimeException("Expected rejection: $label");
}

function sample(string $id, string $rule = 'none', array $changes = []): array
{
    $demo = catalog()['demo'];
    return $changes + [
        'endpoint' => $id, 'mode' => 'test', 'rule' => $rule, 'operator' => 'eq',
        'used' => 'yes', 'nameField' => 'accountNameTH', 'receiverName' => $demo['accountNameTH'],
    ] + $demo;
}

function resultCode(array $form): string
{
    $response = simulate(buildRequest($form), $form);
    return ($response['callback'] ?? $response['response'])['code'];
}

$apis = catalog()['endpoints'];
same(11, count(array_unique(array_column($apis, 'id'))), '11 unique routes');
$count = 0;
foreach ($apis as $api) {
    $id = $api['id'];
    $form = sample($id);
    $request = buildRequest($form);
    $out = simulate($request, $form);
    $expected = match ($api['kind']) {
        'pay' => '200', 'shop', 'history' => '200001',
        default => $id === 'queue' ? '200202' : '200000',
    };
    same($expected, $out['response']['code'], $id);
    same($id === 'queue', isset($out['callback']), "$id callback");
    if ($id === 'queue') {
        same($out['response']['data']['queueId'], $out['callback']['data']['queueId'], 'queue ID');
        same(false, isset($out['callback']['data']['referenceId']), 'callback excludes referenceId');
    }
    if (!$api['verify']) {
        continue;
    }
    same(false, isset($request['payload']) || isset($request['json']['payload']['checkCondition']), 'plain check');
    $options = catalog()['rules'][$api['wallet'] ? 'wallet' : 'bank'];
    foreach ($options as [$rule]) {
        $changes = $rule === 'mismatch' ? ['mobileNumber' => '0800009876', 'accountNumber' => '0000009876'] : [];
        $expected = match ($rule) {
            'none' => '200000', 'duplicate' => '200501', 'mismatch' => '200401', default => '200200',
        };
        same($expected, resultCode(sample($id, $rule, $changes)), "$id $rule");
        $count++;
    }
}
same(57, $count, 'bank, wallet and queue rule coverage');
echo "PASS 11 APIs and $count verification cases\n";

same('200200', resultCode(sample('qr', 'duplicate', ['used' => 'no'])), 'unused');
same('200402', resultCode(sample('image', 'amount', ['amount' => '250'])), 'amount mismatch');
same('200200', resultCode(sample('link', 'amount', ['amount' => '198.50', 'operator' => 'gte'])), 'amount gte');
same('200200', resultCode(sample('qr', 'amount', ['amount' => '200', 'operator' => 'lte'])), 'amount lte');
same('200403', resultCode(sample('queue', 'date', ['operator' => 'gte', 'date' => '2026-12-22T10:31'])), 'date');
same('2026-12-22T03:30:00.000Z', bangkokToUtc('2026-12-22T10:30'), 'Thai time');
same('200200', resultCode(sample('qr', 'name', ['nameField' => 'accountNameEN', 'receiverName' => 'Demo Store'])), 'English');
same('200200', resultCode(sample('qr', 'number', ['accountNumber' => 'xxx-xxx-1234'])), 'masked');
same('200401', resultCode(sample('wallet-file', 'mobile', ['mobileNumber' => '0800009876'])), 'wallet receiver');
foreach (['-1', '0', '1e3', '1.234'] as $value) {
    rejects(fn() => buildRequest(sample('qr', 'amount', ['amount' => $value])), 'amount');
}
rejects(fn() => bangkokToUtc('2026-02-31T10:00'), 'calendar');
rejects(fn() => buildRequest(sample('wallet-qr', 'all')), 'wallet rule');
rejects(fn() => buildRequest(sample('history', changes: ['referenceId' => '../'])), 'reference');
rejects(fn() => buildRequest(sample('image', changes: ['mode' => 'live'])), 'missing file');
rejects(fn() => buildRequest(sample('image'), 'not an image'), 'file type');
rejects(fn() => buildRequest(sample('base64', changes: ['imageBase64' => '***'])), 'encoding');
rejects(fn() => buildRequest(sample('link', changes: ['imageUrl' => 'file:///test'])), 'scheme');
rejects(fn() => buildRequest(sample('qr', changes: ['mode' => 'live'])), 'demo in live');
echo "PASS input validation, comparisons and receiver checks\n";

// An injected transport keeps these tests offline even on a configured workstation.
$env = ['SLIP2GO_REST_KEY' => 'fixture-rest', 'SLIP2GO_QUEUE_KEY' => 'fixture-queue'];
same(['origin' => '', 'rest' => true, 'queue' => true], settings($env), 'public settings');
foreach ($apis as $api) {
    $id = $api['id'];
    $form = sample($id, 'amount', [
        'mode' => 'live', 'origin' => CONNECT, 'qrCode' => 'SYNTHETIC',
        'imageUrl' => 'https://example.invalid/fixture.png', 'imageBase64' => 'aW1hZ2U=',
    ]);
    $spec = buildRequest($form, "\x89PNG\r\n\x1a\n");
    $transport = static function (string $url, string $key, array $request) use ($api, $id, $form): array {
        same(CONNECT . str_replace('{referenceId}', $form['referenceId'], $api['path']), $url, 'URL');
        same($id === 'queue' ? 'fixture-queue' : 'fixture-rest', $key, 'credential selection');
        $condition = ['checkAmount' => ['type' => 'eq', 'amount' => '199.00']];
        if ($api['kind'] === 'file') {
            same($condition, json_decode($request['payload'], true), 'multipart payload');
            same('image/png', $request['file']['type'], 'multipart file type');
        } elseif ($api['kind'] === 'pay') {
            same(['promptPayCode', 'promptPayType', 'accountName', 'amount'], array_keys($request['json']), 'PromptPay');
        } elseif ($api['method'] === 'GET') {
            same(false, isset(preview($request)['body']), 'GET without body');
        } else {
            same($condition, $request['json']['payload']['checkCondition'], 'JSON condition');
        }
        return ['http' => 401, 'raw' => '{"code":"401001","message":"example","extra":true}'];
    };
    $result = sendLive($spec, $form, $env, $transport);
    same(401, $result['http'], 'upstream HTTP status');
    same('401001', $result['response']->code, 'upstream error');
    same(true, $result['response']->extra, 'preserve extra fields');
    same(false, str_contains(json_encode(preview($spec)), 'fixture-rest'), 'key excluded');
}
$never = static fn() => throw new RuntimeException('Unexpected outbound request');
$form = sample('shop', changes: ['mode' => 'live', 'origin' => CONNECT]);
$spec = buildRequest($form);
rejects(fn() => sendLive($spec, $form, [], $never), 'missing key');
rejects(fn() => sendLive($spec, ['key' => "a\nb"] + $form, $env, $never), 'invalid key');
foreach (['http://connect.slip2go.com', CONNECT . '.example.invalid', CONNECT . '/api'] as $bad) {
    rejects(fn() => sendLive($spec, ['origin' => $bad] + $form, $env, $never), 'incorrect origin');
}
$badJson = sendLive($spec, $form, $env, static fn() => ['http' => 503, 'raw' => 'maintenance']);
same(503, $badJson['http'], 'non-JSON status');
same(true, isset($badJson['error']) && !isset($badJson['response']), 'no synthetic fallback');
echo "PASS offline Live request checks for 11 APIs, errors and secrets\n";
