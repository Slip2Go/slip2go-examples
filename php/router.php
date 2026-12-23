<?php
declare(strict_types=1);

namespace Slip2Go;

use InvalidArgumentException;
use RuntimeException;
use Throwable;

require_once __DIR__ . '/src/Connect.php';
require_once __DIR__ . '/src/Simulation.php';

ini_set('display_errors', '0');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");

function respond(int $status, array $data): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_FLAGS);
    exit;
}

function environment(): array
{
    $path = __DIR__ . '/.env';
    $values = is_file($path) ? parse_ini_file($path, false, INI_SCANNER_RAW) : [];
    check(is_array($values), 'อ่านการตั้งค่าใน .env ไม่ได้');
    $env = [];
    foreach (['SLIP2GO_API_URL', 'SLIP2GO_REST_KEY', 'SLIP2GO_QUEUE_KEY'] as $name) {
        $value = getenv($name);
        $env[$name] = $value === false ? ($values[$name] ?? '') : $value;
    }
    return $env;
}

function upload(?array $file): ?string
{
    if (!$file || $file['error'] === UPLOAD_ERR_NO_FILE) {
        return null;
    }
    check($file['error'] === UPLOAD_ERR_OK && $file['size'] <= MAX_IMAGE_BYTES
        && is_uploaded_file($file['tmp_name']), 'อัปโหลดไม่สำเร็จ ตรวจขนาดไฟล์และค่า upload_max_filesize');
    $bytes = file_get_contents($file['tmp_name']);
    check($bytes !== false, 'อ่านไฟล์รูปไม่ได้');
    return $bytes;
}

$host = $_SERVER['HTTP_HOST'] ?? '';
$port = $_SERVER['SERVER_PORT'] ?? '';
if (PHP_SAPI !== 'cli-server' || ($_SERVER['REMOTE_ADDR'] ?? '') !== '127.0.0.1'
    || !in_array($host, ["127.0.0.1:$port", "localhost:$port"], true)) {
    respond(403, ['error' => 'Local only']);
}
$path = $_SERVER['REQUEST_URI'];
$method = $_SERVER['REQUEST_METHOD'];
$assets = [
    '/index.html' => 'text/html',
    '/app.mjs' => 'text/javascript',
    '/catalog.mjs' => 'text/javascript',
    '/request.mjs' => 'text/javascript',
    '/result.mjs' => 'text/javascript',
    '/style.css' => 'text/css',
    '/banks.json' => 'application/json',
    '/catalog.json' => 'application/json',
    '/logo.svg' => 'image/svg+xml',
];
if ($path === '/') {
    $path = '/index.html';
}
if ($method === 'GET' && isset($assets[$path])) {
    header('Content-Type: ' . $assets[$path] . '; charset=utf-8');
    readfile(__DIR__ . '/public' . $path);
    exit;
}

try {
    if ($method === 'GET' && $path === '/settings') {
        respond(200, settings(environment()));
    }
    if ($method !== 'POST' || $path !== '/run') {
        respond(404, ['error' => 'Not found']);
    }
    if (($_SERVER['HTTP_ORIGIN'] ?? '') !== 'http://' . $host || ($_SERVER['HTTP_X_PLAYGROUND'] ?? '') !== '1') {
        respond(403, ['error' => 'Local only']);
    }
    check(str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'multipart/form-data;'), 'ข้อมูลคำขอไม่ถูกต้อง');
    check((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) <= 8 * 1024 * 1024 && $_POST !== [],
        'ตรวจขนาดคำขอและค่า post_max_size (สูงสุด 8 MB)');

    $spec = buildRequest($_POST, upload($_FILES['file'] ?? null));
    $started = microtime(true);
    $test = $spec['mode'] === 'test';
    $result = $test ? simulate($spec, $_POST) : sendLive($spec, $_POST, environment());
    $delay = ($test ? random_int(1000, 2800) : 1000) - (microtime(true) - $started) * 1000;
    if ($delay > 0) {
        usleep((int) ($delay * 1000));
    }
    respond(200, ['mode' => $spec['mode'], 'request' => preview($spec)] + $result);
} catch (InvalidArgumentException $error) {
    respond(400, ['error' => $error->getMessage()]);
} catch (RuntimeException $error) {
    respond(502, ['error' => $error->getMessage()]);
} catch (Throwable) {
    respond(500, ['error' => 'ประมวลผลไม่ได้ กรุณาตรวจสอบข้อมูลและประวัติก่อนส่งซ้ำ']);
}
