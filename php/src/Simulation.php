<?php
declare(strict_types=1);

namespace Slip2Go;

require_once __DIR__ . '/Request.php';

function compareValue(int|float $actual, int|float $expected, string $type): bool
{
    return match ($type) {
        'gte' => $actual >= $expected,
        'lte' => $actual <= $expected,
        'eq' => $actual == $expected,
    };
}

function verifyDemo(array $rules, array $data, bool $used): string
{
    if (!$rules) {
        return '200000';
    }
    if (($rules['checkDuplicate'] ?? false) && $used) {
        return '200501';
    }

    // Match only the synthetic receiver. Live verification is performed by Slip2Go.
    $demo = catalog()['demo'];
    foreach ($rules['checkReceiver'][0] ?? [] as $name => $value) {
        $matches = $name === 'accountNumber'
            ? preg_match('/^' . str_replace(['x', 'X'], '.', $value) . '$/D', $demo[$name])
            : $demo[$name] === $value;
        if (!$matches) {
            return '200401';
        }
    }
    $amount = $rules['checkAmount'] ?? null;
    if ($amount && !compareValue($data['amount'], (float) $amount['amount'], $amount['type'])) {
        return '200402';
    }
    $date = $rules['checkDate'] ?? null;
    if ($date && !compareValue(strtotime($data['dateTime']), strtotime($date['date']), $date['type'])) {
        return '200403';
    }
    return '200200';
}

function simulate(array $spec, array $form): array
{
    check($spec['mode'] === 'test', 'ต้องเลือกโหมด Test');
    $samples = json_decode(file_get_contents(__DIR__ . '/samples.json'), true, flags: JSON_THROW_ON_ERROR);
    $api = $spec['api'];
    $reply = static fn(string $code, array $data) => [
        'code' => $code, 'message' => $samples['messages'][$code], 'data' => $data,
    ];
    $ok = static fn(array $response) => ['http' => 200, 'response' => $response];
    if ($api['kind'] === 'shop') {
        return $ok($reply('200001', $samples['account']));
    }
    if ($api['kind'] === 'history') {
        return $ok($reply('200001', ['referenceId' => $spec['ref']] + $samples['bank']));
    }
    if ($api['kind'] === 'pay') {
        $body = $spec['json'];
        $qr = $api['id'] === 'promptpay'
            ? ['qrCode' => 'DEMO-PROMPTPAY-' . $body['amount']]
            : ['qrImageLink' => 'https://example.invalid/demo-qr.png'];
        return $ok($reply('200', $qr + ['accountName' => $body['accountName'], 'amount' => $body['amount']]));
    }
    $data = $samples[$api['wallet'] ? 'wallet' : 'bank'];
    $code = verifyDemo($spec['rules'], $data, ($form['used'] ?? '') === 'yes');
    if ($api['id'] === 'queue') {
        unset($data['referenceId']);
        return $ok($reply('200202', $samples['queue'])) + [
            'callback' => $reply($code, $samples['queue'] + $data),
        ];
    }
    $response = $reply($code, $data);
    if ($api['wallet']) {
        $response['type'] = 'truemoney-truemoney';
    }
    return $ok($response);
}
