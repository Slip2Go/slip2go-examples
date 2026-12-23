# Slip2Go API Examples

เลือกภาษาที่ใช้แล้วดาวน์โหลดตัวอย่าง Slip2Go ไปลองบนเครื่องของคุณ ทั้งสองภาษารองรับ 11 API สำหรับตรวจสลิปธนาคารและ TrueMoney สร้าง QR พร้อมเพย์ ดูข้อมูลร้านค้า และรับผลผ่าน Queue API

[เว็บไซต์ Slip2Go](https://slip2go.com/) · [คู่มือสำหรับนักพัฒนา](https://slip2go.com/guide)

## เลือกภาษา

| โปรเจกต์และคู่มือ | ดาวน์โหลด | สิ่งที่ต้องมี | เปิดในเครื่อง |
| --- | --- | --- | --- |
| [Node.js](https://github.com/Slip2Go/slip2go-example-nodejs) | [Node.js ZIP](https://github.com/Slip2Go/slip2go-example-nodejs/archive/refs/heads/main.zip) | Node.js 24 ขึ้นไป | [พอร์ต 3391](http://127.0.0.1:3391) |
| [PHP](https://github.com/Slip2Go/slip2go-example-php) | [PHP ZIP](https://github.com/Slip2Go/slip2go-example-php/archive/refs/heads/main.zip) | PHP CLI 8.2 ขึ้นไป และ cURL สำหรับ Live | [พอร์ต 3392](http://127.0.0.1:3392) |

แต่ละโปรเจกต์รันได้แยกกัน หากดาวน์โหลด ZIP ให้แตกไฟล์ เปิด Terminal ในโฟลเดอร์โปรเจกต์ แล้วใช้เฉพาะคำสั่งเริ่มเซิร์ฟเวอร์บรรทัดสุดท้ายของภาษาที่เลือก

## เริ่มในโหมด Test

โหมด Test ใช้ข้อมูลจำลองโดยไม่ต้องสมัครบัญชีหรือใส่คีย์ หากใช้ Git ให้เลือกชุดคำสั่งตามภาษา

### Node.js

```sh
git clone https://github.com/Slip2Go/slip2go-example-nodejs.git
cd slip2go-example-nodejs
npm start
```

### PHP

```sh
git clone https://github.com/Slip2Go/slip2go-example-php.git
cd slip2go-example-php
php -d upload_max_filesize=5M -d post_max_size=8M -S 127.0.0.1:3392 -t public router.php
```

### ลองตรวจยอดออเดอร์ 199 บาท

เปิดลิงก์พอร์ตของภาษาที่เลือกในตารางด้านบน

1. เลือก **ตรวจด้วย QR Code** และเงื่อนไขตรวจจำนวนเงิน
2. ตั้งยอดให้เท่ากับ **199.00 บาท** แล้วกดส่งตรวจสลิป ผลจำลองจะได้ `200200` เมื่อยอดตรง
3. เปลี่ยนยอดเป็น **250.00 บาท** แล้วส่งอีกครั้ง เปรียบเทียบ `200402` กับผลครั้งแรกในแท็บ Response
4. เปิดแท็บ Request เพื่อดูว่าระบบส่งเงื่อนไข `checkAmount` อย่างไร

กด Ctrl+C เพื่อปิดเซิร์ฟเวอร์ ทดสอบแบบออฟไลน์ในโฟลเดอร์โปรเจกต์ด้วย `npm test` สำหรับ Node.js หรือ `php test/run.php` สำหรับ PHP

## เลือก API ให้ตรงกับงาน

| งาน | คู่มือ |
| --- | --- |
| ตรวจสลิปธนาคาร | [QR Code](https://slip2go.com/guide/api-documentation/rest-api/qr-code) · [ไฟล์รูป](https://slip2go.com/guide/api-documentation/rest-api/image) · [Base64](https://slip2go.com/guide/api-documentation/rest-api/base64) · [ลิงก์รูป](https://slip2go.com/guide/api-documentation/rest-api/image-url) |
| ตรวจสลิป TrueMoney | [QR Code](https://slip2go.com/guide/api-documentation/rest-api/truemoney/qr-code) · [ไฟล์รูป](https://slip2go.com/guide/api-documentation/rest-api/truemoney/image) |
| เรียกข้อมูล | [สลิปย้อนหลัง](https://slip2go.com/guide/api-documentation/rest-api/slip-history) · [ข้อมูลร้านค้า](https://slip2go.com/guide/api-documentation/rest-api/account-info) |
| สร้าง QR พร้อมเพย์ | [ข้อมูล QR](https://slip2go.com/guide/api-documentation/rest-api/promptpay-qr) · [ลิงก์รูป QR](https://slip2go.com/guide/api-documentation/rest-api/promptpay-qr-url) |
| รับผลตรวจภายหลัง | [Queue และ Callback](https://slip2go.com/guide/api-documentation/queue-api/qr-code) |

## ก่อนใช้ Live

โหมด Live จะส่งข้อมูลจริงและอาจใช้โควตาของร้าน ตรวจวิธีตั้งค่า Connect URL และ Secret Key ในคู่มือ [Node.js](https://github.com/Slip2Go/slip2go-example-nodejs#readme) หรือ [PHP](https://github.com/Slip2Go/slip2go-example-php#readme) ก่อนใช้งาน คำตอบ `200202` ของ Queue แสดงว่าระบบรับงานแล้ว ให้รอผลตรวจที่ Webhook ของร้านก่อนอัปเดตสถานะชำระเงิน

ตัวอย่างนี้ใช้ในเครื่องเท่านั้น เก็บคีย์ไว้ฝั่งเซิร์ฟเวอร์เมื่อนำไปเชื่อมกับระบบจริง ใช้ข้อมูลสมมติเมื่อแจ้งปัญหา ห้ามแนบไฟล์ `.env` คีย์ สลิปจริง หรือข้อมูลบัญชีใน Issues และ Pull requests

## English quick start

Choose the [Node.js 24+ example](https://github.com/Slip2Go/slip2go-example-nodejs) or the [PHP 8.2+ example](https://github.com/Slip2Go/slip2go-example-php). Clone that repository or download its ZIP, then start the server from the project root. Open [Node.js on port 3391](http://127.0.0.1:3391) or [PHP on port 3392](http://127.0.0.1:3392). Both playgrounds start in **Test** mode with synthetic receipts and no API key.

**Live** sends real requests and may use your quota. Enter your Slip2Go Connect URL and the appropriate REST or Queue key locally. A queue acknowledgement only confirms receipt of the job. Wait for the callback at your configured webhook before marking an order as paid.

## ลิงก์เดิม

ยังเปิดตัวอย่างรุ่นเดิมของ [Node.js](./nodejs/) และ [PHP](./php/) ได้จากลิงก์ที่เคยบันทึกไว้ สำหรับโค้ดและคู่มือล่าสุด ให้เลือกโปรเจกต์ตามภาษาจากตารางด้านบน
