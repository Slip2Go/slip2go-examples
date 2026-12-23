<?php
declare(strict_types=1);

namespace Slip2Go;

use CURLStringFile;
use JsonException;
use RuntimeException;

require_once __DIR__ . '/Request.php';

const CONNECT = 'https://connect.slip2go.com';

function settings(array $env): array
{
    $origin = rtrim(trim($env['SLIP2GO_API_URL'] ?? ''), '/');
    check($origin === '' || preg_match('#^https://[a-z0-9-]+(?:\.[a-z0-9-]+)*\.slip2go\.com$#D', $origin),
        'ตรวจสอบ SLIP2GO_API_URL ใน .env');
    return [
        'origin' => $origin,
        'rest' => trim($env['SLIP2GO_REST_KEY'] ?? '') !== '',
        'queue' => trim($env['SLIP2GO_QUEUE_KEY'] ?? '') !== '',
    ];
}

// Use sendLive() below for validated destinations and per-API key selection.
function curlRequest(string $url, string $key, array $spec): array
{
    if (!extension_loaded('curl')) {
        throw new RuntimeException('กรุณาเปิด extension curl ใน php.ini ก่อนใช้งาน Live');
    }
    $headers = ['Authorization: Bearer ' . $key, 'Accept: application/json'];
    $options = [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 45,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
    ];
    if (isset($spec['file'])) {
        $file = $spec['file'];
        $fields = ['file' => new CURLStringFile($file['bytes'], $file['name'], $file['type'])];
        if (isset($spec['payload'])) {
            $fields['payload'] = $spec['payload'];
        }
        // Let cURL set the multipart boundary.
        $options[CURLOPT_POSTFIELDS] = $fields;
    } elseif (isset($spec['json'])) {
        $headers[] = 'Content-Type: application/json';
        $options[CURLOPT_POSTFIELDS] = json_encode($spec['json'], JSON_FLAGS);
    }
    $options[CURLOPT_HTTPHEADER] = $headers;
    $curl = curl_init($url);
    curl_setopt_array($curl, $options);
    $raw = curl_exec($curl);
    if ($raw === false) {
        throw new RuntimeException(curl_errno($curl) === CURLE_OPERATION_TIMEDOUT
            ? 'รอคำตอบเกินเวลา กรุณาตรวจสอบประวัติก่อนส่งซ้ำ'
            : 'เชื่อมต่อไม่ได้ กรุณาตรวจสอบการเชื่อมต่อและประวัติก่อนส่งซ้ำ');
    }
    return ['http' => curl_getinfo($curl, CURLINFO_RESPONSE_CODE), 'raw' => $raw];
}

function sendLive(array $spec, array $form, array $env, ?callable $transport = null): array
{
    check($spec['mode'] === 'live', 'ต้องเลือกโหมด Live');
    $allowed = settings($env)['origin'] ?: CONNECT;
    $origin = rtrim(field($form, 'origin'), '/');
    check($origin === $allowed, 'ใช้ URL ของ Slip2Go Connect ที่กำหนดไว้ โดยไม่เติม /api ต่อท้าย');
    $keyName = $spec['api']['id'] === 'queue' ? 'SLIP2GO_QUEUE_KEY' : 'SLIP2GO_REST_KEY';
    $input = $form['key'] ?? '';
    check(is_string($input), 'ตรวจสอบ Secret Key');
    $key = trim($input) !== '' ? trim($input) : trim($env[$keyName] ?? '');
    check((bool) preg_match('/^[!-~]+$/D', $key), 'ใส่ Secret Key ให้ตรงกับ API โดยไม่เติม Bearer');

    $transport ??= __NAMESPACE__ . '\curlRequest';
    $result = $transport($origin . $spec['path'], $key, $spec);
    $http = $result['http'];
    try {
        $response = json_decode($result['raw'], flags: JSON_THROW_ON_ERROR | JSON_BIGINT_AS_STRING);
    } catch (JsonException) {
        return ['http' => $http, 'error' => 'Slip2Go ส่งคำตอบที่อ่านเป็น JSON ไม่ได้'];
    }
    return ['http' => $http, 'response' => $response];
}
