# Slip2Go API Playground สำหรับ PHP

ทดลองตรวจสลิปธนาคารและ TrueMoney สร้าง QR พร้อมเพย์ และดูตัวอย่าง Queue API บนเครื่องของคุณ เลือกได้ 11 API พร้อมแท็บ Request และ Response ที่คัดลอกได้

[คู่มือ API](https://slip2go.com/guide/api-documentation/rest-api/qr-code) · [คู่มือ Queue](https://slip2go.com/guide/api-documentation/queue-api/qr-code) · [ตัวอย่างภาษาอื่น](../README.md)

## เปิดในเครื่อง

ใช้ PHP CLI 8.2 ขึ้นไป โหมด Test ใช้ PHP ที่ติดตั้งไว้ได้เลย ส่วน Live ต้องเปิดส่วนขยาย cURL ด้วย ทั้งสองโหมดรันได้โดยไม่ต้องติดตั้ง Composer หรือ Node.js

เปิด Terminal ในโฟลเดอร์ `php` ที่มีไฟล์ `router.php` แล้วรัน

```sh
php -v
php -d upload_max_filesize=5M -d post_max_size=8M -S 127.0.0.1:3392 -t public router.php
```

เปิด [http://127.0.0.1:3392](http://127.0.0.1:3392) โปรแกรมจะเริ่มที่ **Test** เสมอ หากพอร์ตถูกใช้งานอยู่ ให้เปลี่ยน 3392 ทั้งในคำสั่งและที่อยู่ในเบราว์เซอร์ กด Ctrl+C เพื่อหยุดเซิร์ฟเวอร์

## ลองตรวจยอดออเดอร์ 199 บาท

1. เลือก **ตรวจด้วย QR Code** แล้วคงข้อความตัวอย่างไว้
2. เลือก **ตรวจจำนวนเงิน** ตั้งตัวเปรียบเทียบเป็น **เท่ากับ** และยอดเป็น **199.00**
3. กด **ส่งตรวจสลิป** รอประมาณ 1–3 วินาที แล้วดูผล `200200` ในแท็บ Response
4. เปลี่ยนยอดเป็น **250.00** แล้วลองส่งอีกครั้ง จะได้ `200402` เปิดแท็บ Request เพื่อเปรียบเทียบ `payload.checkCondition.checkAmount`

![หน้าจอ PHP Playground แสดงผลตัวอย่างผ่านเงื่อนไขผู้รับพร้อม JSON](./docs/playground.png)

Test ใช้ข้อมูลจำลองจาก [samples.json](./src/samples.json) ไม่มีการอ่านสลิปกับธนาคารหรือสร้าง QR ที่จ่ายได้จริง การทดสอบรูปภาพเว้นช่องไฟล์ว่างได้ สลิปจำลองโอนวันที่ 22 ธันวาคม 2569 เวลา 10:30 น. ตามเวลาไทย

| เงื่อนไข | วิธีลองใน Test | ผลที่คาดหวัง |
| --- | --- | --- |
| ตรวจสลิปอย่างเดียว | คงค่าเริ่มต้น | `200000` พบสลิป ยังไม่ได้ตรวจเงื่อนไข |
| สลิปซ้ำ | สลับระหว่างเคยใช้แล้วกับยังไม่เคยใช้ | `200501` หรือ `200200` |
| วันที่และเวลา | ตั้งแต่เวลา 10:31 น. ในวันเดียวกัน | `200403` |
| จำนวนเงิน | ยอดเท่ากับ 250 บาท | `200402` |
| เลขบัญชี | 0000001234 | `200200` |
| ชื่อบัญชี | ร้านตัวอย่าง หรือ Demo Store ตามภาษาที่เลือก | `200200` |
| ประเภทบัญชี | 01004 | `200200` |
| เลข ชื่อ และประเภท | ใช้ค่าตัวอย่างทั้งสามช่อง | `200200` |
| ผู้รับไม่ตรง | ลองเลขลงท้าย 9876 แล้วแก้เป็น 1234 | `200401` แล้วได้ `200200` |

TrueMoney ใช้เบอร์ผู้รับ `0800001234` สำหรับทดสอบเงื่อนไขผู้รับ เลือกเบอร์ไม่ตรงเพื่อดูผล `200401`

## ตั้งค่า Live

ทุกครั้งที่กดส่งในโหมด Live จะเรียกบริการจริงและอาจใช้โควตาของร้าน ให้ใช้เฉพาะข้อมูลที่ได้รับอนุญาต

1. ตรวจว่าเปิด cURL แล้วด้วย `php --ri curl` หากไม่พบ ให้ดูไฟล์ตั้งค่าที่ PHP CLI ใช้ด้วย `php --ini` แล้วเปิดส่วนขยาย cURL
2. เลือก Live กรอก Connect URL ที่ได้รับ เช่น `https://connect.slip2go.com` โดยไม่เติม `/api` ตามท้าย
3. ใส่ REST Secret Key สำหรับ 10 เส้นแรก หรือ Queue Secret Key สำหรับ Queue โดยไม่เติม `Bearer` การสลับกลุ่มจะล้างคีย์ในฟอร์ม
4. กรอกข้อมูลของคุณเอง ตรวจคำขอ แล้วกดส่งครั้งเดียว ตรวจทั้ง HTTP status และ `code` หากหมดเวลา ให้ตรวจประวัติก่อนส่งซ้ำ

อีกทางหนึ่งคือคัดลอก [ไฟล์ตั้งค่าตัวอย่าง](./.env.example) เป็น `.env` ข้าง `router.php` แล้วใส่ `SLIP2GO_API_URL`, `SLIP2GO_REST_KEY` หรือ `SLIP2GO_QUEUE_KEY` ตามที่ใช้ ค่าจาก environment ของระบบมีลำดับก่อนค่าในไฟล์ คีย์ที่กรอกในฟอร์มมีลำดับก่อนคีย์บนเซิร์ฟเวอร์

ค่าเริ่มต้นรับเฉพาะ `https://connect.slip2go.com` หากได้รับ URL อื่น ให้กำหนด HTTPS origin ภายใต้โดเมน slip2go.com ใน `SLIP2GO_API_URL` โปรแกรมไม่ตาม redirect และไม่ส่งซ้ำอัตโนมัติ ระยะเวลารอสูงสุดของ cURL คือ 45 วินาที

ใช้เซิร์ฟเวอร์ตัวอย่างภายในเครื่องเท่านั้น เก็บคีย์ของระบบจริงไว้ฝั่งเซิร์ฟเวอร์ ห้ามเผยแพร่คีย์ สลิปจริง หรือข้อมูลบัญชีใน Git และ Issues

## เรียกจากโค้ด PHP ของคุณ

ตัวอย่างนี้ใช้ฟังก์ชันของ Playground เพื่อตรวจข้อความ QR พร้อมเงื่อนไขยอดเงินโดยไม่ต้องเปิดหน้าเว็บ คัดลอกตัวอย่างลงในไฟล์ที่อยู่ข้าง `router.php` แล้วส่งค่า QR และยอดออเดอร์จากระบบของคุณเข้าไปในฟังก์ชัน กำหนด `SLIP2GO_REST_KEY` ใน environment ของเซิร์ฟเวอร์ก่อนเรียกใช้ การเรียกฟังก์ชันนี้จะส่งคำขอจริง

```php
<?php
require_once __DIR__ . '/src/Connect.php';

function verifyOrder(string $qrCode, string $orderAmount): array
{
    $form = [
        'mode' => 'live',
        'origin' => Slip2Go\CONNECT,
        'endpoint' => 'qr',
        'qrCode' => $qrCode,
        'rule' => 'amount',
        'operator' => 'eq',
        'amount' => $orderAmount,
    ];
    $env = ['SLIP2GO_REST_KEY' => getenv('SLIP2GO_REST_KEY') ?: ''];
    return Slip2Go\sendLive(Slip2Go\buildRequest($form), $form, $env);
}
```

อ่านสถานะ HTTP จาก `$result['http']` และรหัสผลตรวจจาก `$result['response']->code` เมื่อได้ JSON หากอ่าน JSON ไม่ได้จะมี `$result['error']` เงื่อนไขยอดเงินเพียงอย่างเดียวไม่ยืนยันบัญชีผู้รับหรือการใช้สลิปซ้ำ ตรวจเงื่อนไขที่ระบบร้านค้าต้องการให้ครบก่อนเปลี่ยนสถานะออเดอร์

## API ที่รองรับ

| ค่า endpoint | วิธีส่ง | เส้นทาง |
| --- | --- | --- |
| `qr` | POST JSON | /api/verify-slip/qr-code/info |
| `image` | POST multipart | /api/verify-slip/qr-image/info |
| `base64` | POST JSON | /api/verify-slip/qr-base64/info |
| `link` | POST JSON | /api/verify-slip/qr-image-link/info |
| `wallet-qr` | POST JSON | /api/verify-slip/truemoney/qr-code |
| `wallet-file` | POST multipart | /api/verify-slip/truemoney/image |
| `history` | GET | /api/verify-slip/{referenceId} |
| `shop` | GET | /api/account/info |
| `promptpay` | POST JSON | /api/qr-payment/generate-qr-code |
| `promptpay-link` | POST JSON | /api/qr-payment/generate-qr-image-link |
| `queue` | POST JSON | /api/queue/verify-slip/qr-code |

- QR, Base64, ลิงก์รูป และ Queue ใช้ `payload.checkCondition` เมื่อมีเงื่อนไข
- รูปธนาคารและ TrueMoney ใช้ `file` และ `payload` ที่เป็นข้อความ JSON ของเงื่อนไขโดยตรง ตัวอย่างรองรับ PNG และ JPEG ถึง 5 MB
- Queue ตอบ `200202` พร้อม `queueId` เมื่อรับงาน ให้รอผลตรวจสุดท้ายที่ Webhook ของร้านก่อนยืนยันการชำระเงิน ใน Test มีแท็บ Callback จำลอง ส่วน Live ตัวอย่างนี้ไม่ได้เปิดรับ Webhook จริง

## โครงสร้างและการทดสอบ

- [router.php](./router.php) รับคำขอจากหน้าเว็บในเครื่อง
- [src/Request.php](./src/Request.php) ตรวจข้อมูล สร้าง JSON และเตรียมไฟล์
- [src/Connect.php](./src/Connect.php) เลือกคีย์และส่งด้วย cURL
- [src/Simulation.php](./src/Simulation.php) สร้างผลตรวจจำลอง
- [public/](./public/) มีหน้าจอและ [รายการ API](./public/catalog.json) ที่ PHP ใช้ร่วมกับเบราว์เซอร์

รัน `php test/run.php` ในโฟลเดอร์นี้เพื่อทดสอบ 11 API และเงื่อนไขโดยไม่ใช้คีย์หรือเชื่อมต่อภายนอก

## English quick start

Run the server command above from the `php` directory with PHP CLI 8.2 or newer. Open [the local playground](http://127.0.0.1:3392) in a modern browser. Test mode uses synthetic receipts. Run `php test/run.php` for offline checks. Live mode requires the PHP cURL extension, your Connect URL and the matching REST or Queue key. Requests may consume quota. Keep credentials and receipts private.
