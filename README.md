# Slip2Go API Examples

ลองตรวจสลิปธนาคารและ TrueMoney สร้าง QR พร้อมเพย์ และดูผลตรวจผ่าน Queue API บนเครื่องของคุณ เลือกใช้ Node.js หรือ PHP ได้ทั้ง 11 API พร้อมตัวอย่าง Request และ Response ที่คัดลอกได้

[เว็บไซต์ Slip2Go](https://slip2go.com/) · [คู่มือสำหรับนักพัฒนา](https://slip2go.com/guide) · [Node.js Playground](./nodejs/) · [PHP Playground](./php/)

## เริ่มในโหมด Test

ดาวน์โหลดโค้ดครั้งเดียวแล้วเลือกโฟลเดอร์ของภาษาที่ใช้ โหมด Test เปิดในเบราว์เซอร์ได้โดยไม่ต้องสมัครบัญชีหรือใส่คีย์

```sh
git clone https://github.com/Slip2Go/slip2go-examples.git
cd slip2go-examples
```

| ตัวอย่าง | สิ่งที่ต้องมี | เปิดในเครื่อง | ทดสอบออฟไลน์ |
| --- | --- | --- | --- |
| [Node.js](./nodejs/) | Node.js 24 ขึ้นไป | [พอร์ต 3391](http://127.0.0.1:3391) | `npm test` |
| [PHP](./php/) | PHP CLI 8.2 ขึ้นไป และ cURL สำหรับ Live | [พอร์ต 3392](http://127.0.0.1:3392) | `php test/run.php` |

### Node.js

```sh
cd nodejs
npm start
```

### PHP

```sh
cd php
php -d upload_max_filesize=5M -d post_max_size=8M -S 127.0.0.1:3392 -t public router.php
```

### ทดลองตรวจยอดเงินของออเดอร์

เปิดลิงก์ในตารางตามภาษาที่เลือก แล้วลองตรวจสลิปตัวอย่าง

1. เลือก **ตรวจด้วย QR Code** และเงื่อนไขตรวจจำนวนเงิน
2. ตั้งยอดให้เท่ากับ **199.00 บาท** แล้วกดส่งตรวจสลิป ผลจำลองจะได้ `200200` เมื่อยอดตรง
3. เปลี่ยนยอดเป็น **250.00 บาท** แล้วส่งอีกครั้ง เปรียบเทียบ `200402` กับผลครั้งแรกในแท็บ Response
4. เปิดแท็บ Request เพื่อดูว่าระบบส่งเงื่อนไข `checkAmount` อย่างไร

กด Ctrl+C เพื่อปิดเซิร์ฟเวอร์ รันคำสั่งทดสอบในตารางจากโฟลเดอร์ของภาษาที่เลือก

## เลือก API ให้ตรงกับงาน

| งาน | คู่มือ |
| --- | --- |
| ตรวจสลิปธนาคาร | [QR Code](https://slip2go.com/guide/api-documentation/rest-api/qr-code) · [ไฟล์รูป](https://slip2go.com/guide/api-documentation/rest-api/image) · [Base64](https://slip2go.com/guide/api-documentation/rest-api/base64) · [ลิงก์รูป](https://slip2go.com/guide/api-documentation/rest-api/image-url) |
| ตรวจสลิป TrueMoney | [QR Code](https://slip2go.com/guide/api-documentation/rest-api/truemoney/qr-code) · [ไฟล์รูป](https://slip2go.com/guide/api-documentation/rest-api/truemoney/image) |
| เรียกข้อมูล | [สลิปย้อนหลัง](https://slip2go.com/guide/api-documentation/rest-api/slip-history) · [ข้อมูลร้านค้า](https://slip2go.com/guide/api-documentation/rest-api/account-info) |
| สร้าง QR พร้อมเพย์ | [ข้อมูล QR](https://slip2go.com/guide/api-documentation/rest-api/promptpay-qr) · [ลิงก์รูป QR](https://slip2go.com/guide/api-documentation/rest-api/promptpay-qr-url) |
| รับผลตรวจภายหลัง | [Queue และ Callback](https://slip2go.com/guide/api-documentation/queue-api/qr-code) |

## ก่อนใช้ Live

โหมด Live จะส่งข้อมูลจริงและอาจใช้โควตาของร้าน ตรวจวิธีตั้งค่า Connect URL และ Secret Key ในคู่มือ [Node.js](./nodejs/README.md) หรือ [PHP](./php/README.md) ก่อนใช้งาน คำตอบ `200202` ของ Queue แสดงว่าระบบรับงานแล้ว ให้รอผลตรวจที่ Webhook ของร้านก่อนอัปเดตสถานะชำระเงิน

ตัวอย่างนี้ใช้ในเครื่องเท่านั้น เก็บคีย์ไว้ฝั่งเซิร์ฟเวอร์เมื่อนำไปเชื่อมกับระบบจริง ใช้ข้อมูลสมมติเมื่อแจ้งปัญหา ห้ามแนบไฟล์ `.env` คีย์ สลิปจริง หรือข้อมูลบัญชีใน Issues และ Pull requests

## English quick start

Clone the repository and run the commands for your language above. Choose [Node.js 24+](./nodejs/) on [port 3391](http://127.0.0.1:3391) or [PHP 8.2+](./php/) on [port 3392](http://127.0.0.1:3392). The Thai interface starts in **Test** mode with simulated receipts. No API key or package installation is required. Run `npm test` from `nodejs` or `php test/run.php` from `php` to test all 11 endpoints offline.

**Live** sends real requests and may use your quota. Enter your Slip2Go Connect URL and the appropriate REST or Queue key locally. A queue acknowledgement only confirms receipt of the job. Wait for the callback at your configured webhook before marking an order as paid.

See the [Node.js transport](./nodejs/src/live.mjs), [PHP cURL transport](./php/src/Connect.php) and [API documentation](https://slip2go.com/guide/api-documentation/rest-api/qr-code). Keep credentials and payment data out of Git and public issues.
