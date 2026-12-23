<?php
declare(strict_types=1);

namespace Slip2Go;

use DateTimeImmutable;
use DateTimeZone;
use InvalidArgumentException;

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const JSON_FLAGS = JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES;

function catalog(): array
{
    static $data;
    return $data ??= json_decode(file_get_contents(__DIR__ . '/../public/catalog.json'), true, flags: JSON_THROW_ON_ERROR);
}

function check(bool $valid, string $message): void
{
    if (!$valid) {
        throw new InvalidArgumentException($message);
    }
}

function field(array $form, string $name): string
{
    $value = $form[$name] ?? null;
    check(is_string($value) && trim($value) !== '', "กรุณากรอก $name");
    return trim($value);
}

function amount(array $form): string
{
    $value = field($form, 'amount');
    check((bool) preg_match('/^\d{1,8}(\.\d{1,2})?$/D', $value) && (float) $value > 0,
        'ระบุจำนวนเงินมากกว่า 0 และทศนิยมไม่เกิน 2 ตำแหน่ง');
    return number_format((float) $value, 2, '.', '');
}

function bangkokToUtc(string $value): string
{
    $format = strlen($value) === 16 ? 'Y-m-d\TH:i' : 'Y-m-d\TH:i:s';
    $date = DateTimeImmutable::createFromFormat('!' . $format, $value, new DateTimeZone('Asia/Bangkok'));
    check($date && $date->format($format) === $value, 'กรุณาระบุวันที่และเวลาไทยที่ถูกต้อง');
    return $date->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d\TH:i:s.000\Z');
}

function conditions(array $form, bool $wallet): array
{
    $rule = field($form, 'rule');
    $options = catalog()['rules'][$wallet ? 'wallet' : 'bank'];
    check(in_array($rule, array_column($options, 0), true), 'เงื่อนไขนี้ใช้กับ API ที่เลือกไม่ได้');
    if ($rule === 'none') {
        return [];
    }
    if ($rule === 'duplicate') {
        return ['checkDuplicate' => true];
    }
    if ($rule === 'date' || $rule === 'amount') {
        $type = field($form, 'operator');
        check(in_array($type, ['eq', 'gte', 'lte'], true), 'เลือกตัวเปรียบเทียบให้ถูกต้อง');
        return $rule === 'amount'
            ? ['checkAmount' => ['type' => $type, 'amount' => amount($form)]]
            : ['checkDate' => ['type' => $type, 'date' => bangkokToUtc(field($form, 'date'))]];
    }
    if ($wallet) {
        $mobile = field($form, 'mobileNumber');
        check((bool) preg_match('/^0\d{9}$/D', $mobile), 'ใส่เบอร์มือถือผู้รับ 10 หลัก');
        return ['checkReceiver' => [['mobileNumber' => $mobile]]];
    }
    $receiver = [];
    $all = $rule === 'all' || $rule === 'mismatch';
    if ($all || $rule === 'number') {
        $number = preg_replace('/[-\s]/', '', field($form, 'accountNumber'));
        check((bool) preg_match('/^[0-9xX]+$/D', $number) && preg_match('/\d/', $number), 'ตรวจสอบเลขบัญชีอีกครั้ง');
        $receiver['accountNumber'] = $number;
    }
    if ($all || $rule === 'name') {
        $name = field($form, 'nameField');
        check(in_array($name, ['accountNameTH', 'accountNameEN'], true), 'เลือกภาษาของชื่อบัญชี');
        $receiver[$name] = field($form, 'receiverName');
    }
    if ($all || $rule === 'type') {
        $type = field($form, 'accountType');
        $banks = json_decode(file_get_contents(__DIR__ . '/../public/banks.json'), true, flags: JSON_THROW_ON_ERROR);
        check(in_array($type, array_column($banks, 0), true), 'กรุณาเลือกประเภทบัญชี');
        $receiver['accountType'] = $type;
    }
    return ['checkReceiver' => [$receiver]];
}

function promptPay(array $form): array
{
    $type = field($form, 'promptPayType');
    $code = preg_replace('/[-\s]/', '', field($form, 'promptPayCode'));
    $pattern = match ($type) {
        'phone_number' => '/^0\d{9}$/D',
        'citizen_id' => '/^\d{13}$/D',
        'e_wallet' => '/^\d+$/D',
        default => throw new InvalidArgumentException('กรุณาเลือกประเภทพร้อมเพย์'),
    };
    check((bool) preg_match($pattern, $code), 'ตรวจสอบหมายเลขพร้อมเพย์อีกครั้ง');
    return [
        'promptPayCode' => $code,
        'promptPayType' => $type,
        'accountName' => field($form, 'accountName'),
        'amount' => amount($form),
    ];
}

// The caller supplies image bytes, never a path from the browser.
function image(?string $bytes, string $mode): array
{
    if ($bytes === null && $mode === 'test') {
        return ['name' => 'demo-slip.png', 'type' => 'image/png', 'bytes' => 'DEMO'];
    }
    check($bytes !== null && strlen($bytes) <= MAX_IMAGE_BYTES, 'เลือกรูป PNG หรือ JPEG ไม่เกิน 5 MB');
    $png = str_starts_with($bytes, "\x89PNG\r\n\x1a\n");
    check($png || str_starts_with($bytes, "\xff\xd8\xff"), 'รับเฉพาะไฟล์ PNG หรือ JPEG');
    return [
        'name' => $png ? 'slip.png' : 'slip.jpg',
        'type' => $png ? 'image/png' : 'image/jpeg',
        'bytes' => $bytes,
    ];
}

function buildRequest(array $form, ?string $imageBytes = null): array
{
    $mode = field($form, 'mode');
    check(in_array($mode, ['test', 'live'], true), 'เลือก Test หรือ Live');
    $id = field($form, 'endpoint');
    $api = array_column(catalog()['endpoints'], null, 'id')[$id] ?? null;
    check($api !== null, 'ไม่พบ API ที่เลือก');
    $spec = ['mode' => $mode, 'api' => $api, 'method' => $api['method'], 'path' => $api['path']];
    $kind = $api['kind'];
    if ($kind === 'shop') {
        return $spec;
    }
    if ($kind === 'history') {
        $ref = field($form, 'referenceId');
        check((bool) preg_match('/^[A-Za-z0-9_-]{1,128}$/D', $ref), 'รหัสอ้างอิงไม่ถูกต้อง');
        $spec['path'] = str_replace('{referenceId}', $ref, $api['path']);
        return $spec + ['ref' => $ref];
    }
    if ($kind === 'pay') {
        return $spec + ['json' => promptPay($form)];
    }

    $rules = conditions($form, $api['wallet']);
    $spec['rules'] = $rules;
    if ($kind === 'file') {
        // Multipart uses the conditions directly in the JSON string named payload.
        $spec['file'] = image($imageBytes, $mode);
        if ($rules) {
            $spec['payload'] = json_encode($rules, JSON_FLAGS);
        }
        return $spec;
    }

    $name = match ($kind) {
        'qr' => 'qrCode', 'url' => 'imageUrl', 'base64' => 'imageBase64',
    };
    $value = field($form, $name);
    if ($kind === 'url') {
        check(filter_var($value, FILTER_VALIDATE_URL) !== false
            && in_array(strtolower(parse_url($value, PHP_URL_SCHEME)), ['http', 'https'], true),
            'ใส่ URL รูปสลิปที่เปิดได้');
    }
    if ($kind === 'base64') {
        $encoded = preg_replace('#^data:image/(png|jpeg|jpg);base64,#i', '', $value);
        $decoded = base64_decode($encoded, true);
        check($decoded !== false && $decoded !== '' && strlen($decoded) <= MAX_IMAGE_BYTES,
            'ตรวจรูปแบบ Base64 และขนาดภาพไม่เกิน 5 MB');
    }
    check($mode === 'test' || $value !== catalog()['demo'][$name], 'กรุณาใส่ข้อมูลจริงสำหรับ Live');
    $payload = [$name => $value];
    if ($rules) {
        $payload['checkCondition'] = $rules;
    }
    return $spec + ['json' => ['payload' => $payload]];
}

function preview(array $spec): array
{
    $out = ['method' => $spec['method'], 'path' => $spec['path']];
    if (isset($spec['file'])) {
        $body = ['file' => $spec['file']['name'] . ' (binary)'];
        if (isset($spec['payload'])) {
            $body['payload'] = $spec['payload'];
        }
        return $out + ['contentType' => 'multipart/form-data', 'body' => $body];
    }
    if (!isset($spec['json'])) {
        return $out;
    }
    $body = $spec['json'];
    $base64 = $body['payload']['imageBase64'] ?? '';
    if (strlen($base64) > 140) {
        $body['payload']['imageBase64'] = substr($base64, 0, 90) . '…';
    }
    return $out + ['contentType' => 'application/json', 'body' => $body];
}
