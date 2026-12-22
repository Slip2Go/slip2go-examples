# Slip2Go API Examples

ลองตรวจสลิปธนาคารและ TrueMoney สร้าง QR พร้อมเพย์ และดูผลตรวจผ่าน Queue API บนเครื่องของคุณ ตัวอย่าง [Node.js Playground](./nodejs/) มี 11 API ให้ลอง พร้อมตัวอย่าง Request และ Response ที่คัดลอกได้

[เว็บไซต์ Slip2Go](https://slip2go.com/) · [คู่มือสำหรับนักพัฒนา](https://slip2go.com/guide) · [วิธีใช้ทั้ง 11 API](./nodejs/README.md)

## เริ่มในโหมด Test

ใช้ Node.js 24 ขึ้นไป ตัวอย่างใช้โมดูลที่มากับ Node.js และเปิดในเบราว์เซอร์ได้โดยไม่ต้องสมัครบัญชีหรือใส่คีย์

```sh
git clone https://github.com/Slip2Go/slip2go-examples.git
cd slip2go-examples/nodejs
npm start
```

เปิด [http://127.0.0.1:3391](http://127.0.0.1:3391) แล้วลองตรวจยอดเงินของออเดอร์ตัวอย่าง

1. เลือก **ตรวจด้วย QR Code** และเงื่อนไขตรวจจำนวนเงิน
2. ตั้งยอดให้เท่ากับ **199.00 บาท** แล้วกดส่งตรวจสลิป ผลจำลองจะได้ `200200` เมื่อยอดตรง
3. เปลี่ยนยอดเป็น **250.00 บาท** แล้วส่งอีกครั้ง เปรียบเทียบ `200402` กับผลครั้งแรกในแท็บ Response
4. เปิดแท็บ Request เพื่อดูว่าระบบส่งเงื่อนไข `checkAmount` อย่างไร

กด Ctrl+C เพื่อปิดเซิร์ฟเวอร์ รัน `npm test` ในโฟลเดอร์ `nodejs` เพื่อตรวจตัวอย่างแบบออฟไลน์

## เลือก API ให้ตรงกับงาน

| งาน | คู่มือ |
| --- | --- |
| ตรวจสลิปธนาคาร | [QR Code](https://slip2go.com/guide/api-documentation/rest-api/qr-code) · [ไฟล์รูป](https://slip2go.com/guide/api-documentation/rest-api/image) · [Base64](https://slip2go.com/guide/api-documentation/rest-api/base64) · [ลิงก์รูป](https://slip2go.com/guide/api-documentation/rest-api/image-url) |
| ตรวจสลิป TrueMoney | [QR Code](https://slip2go.com/guide/api-documentation/rest-api/truemoney/qr-code) · [ไฟล์รูป](https://slip2go.com/guide/api-documentation/rest-api/truemoney/image) |
| เรียกข้อมูล | [สลิปย้อนหลัง](https://slip2go.com/guide/api-documentation/rest-api/slip-history) · [ข้อมูลร้านค้า](https://slip2go.com/guide/api-documentation/rest-api/account-info) |
| สร้าง QR พร้อมเพย์ | [ข้อมูล QR](https://slip2go.com/guide/api-documentation/rest-api/promptpay-qr) · [ลิงก์รูป QR](https://slip2go.com/guide/api-documentation/rest-api/promptpay-qr-url) |
| รับผลตรวจภายหลัง | [Queue และ Callback](https://slip2go.com/guide/api-documentation/queue-api/qr-code) |

## ก่อนใช้ Live

โหมด Live จะส่งข้อมูลจริงและอาจใช้โควตาของร้าน ตรวจ [วิธีตั้งค่า Connect URL และ Secret Key](./nodejs/README.md) ก่อนใช้งาน คำตอบ `200202` ของ Queue แสดงว่าระบบรับงานแล้ว ให้รอผลตรวจที่ Webhook ของร้านก่อนอัปเดตสถานะชำระเงิน

ตัวอย่างนี้ใช้ในเครื่องเท่านั้น เก็บคีย์ไว้ฝั่งเซิร์ฟเวอร์เมื่อนำไปเชื่อมกับระบบจริง ใช้ข้อมูลสมมติเมื่อแจ้งปัญหา ห้ามแนบไฟล์ `.env` คีย์ สลิปจริง หรือข้อมูลบัญชีใน Issues และ Pull requests

## English quick start

Run the commands above with Node.js 24 or later. Open [the local playground](http://127.0.0.1:3391) in a modern browser. The Thai interface starts in **Test** mode with simulated receipts. No API key or package installation is required. Run `npm test` from `nodejs` to test all 11 endpoints offline.

**Live** sends real requests and may use your quota. Enter your Slip2Go Connect URL and the appropriate REST or Queue key locally. A queue acknowledgement only confirms receipt of the job. Wait for the callback at your configured webhook before marking an order as paid.

See the [request builder](./nodejs/public/request.mjs), [server-side transport](./nodejs/src/live.mjs) and [API documentation](https://slip2go.com/guide/api-documentation/rest-api/qr-code). Keep credentials and payment data out of Git and public issues.
