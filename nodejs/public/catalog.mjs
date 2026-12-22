// Public API paths only. No credentials in this module.
export const endpoints = [
  ['qr', 'ตรวจด้วย QR Code', 'qr', '/api/verify-slip/qr-code/info', 'qr-code'],
  ['image', 'ตรวจด้วย Image File', 'file', '/api/verify-slip/qr-image/info', 'image'],
  ['base64', 'ตรวจด้วย Base64', 'base64', '/api/verify-slip/qr-base64/info', 'base64'],
  ['link', 'ตรวจด้วย Image Link', 'url', '/api/verify-slip/qr-image-link/info', 'image-url'],
  [
    'wallet-qr',
    'TrueMoney · QR Code',
    'qr',
    '/api/verify-slip/truemoney/qr-code',
    'truemoney/qr-code',
  ],
  [
    'wallet-file',
    'TrueMoney · Image File',
    'file',
    '/api/verify-slip/truemoney/image',
    'truemoney/image',
  ],
  ['history', 'ดึงข้อมูลสลิปเก่า', 'history', '/api/verify-slip/{referenceId}', 'slip-history'],
  ['shop', 'ดึงข้อมูลร้านค้า', 'shop', '/api/account/info', 'account-info'],
  ['promptpay', 'สร้าง PromptPay QR', 'pay', '/api/qr-payment/generate-qr-code', 'promptpay-qr'],
  [
    'promptpay-link',
    'สร้างลิงก์รูป PromptPay QR',
    'pay',
    '/api/qr-payment/generate-qr-image-link',
    'promptpay-qr-url',
  ],
  ['queue', 'Queue API', 'qr', '/api/queue/verify-slip/qr-code', 'qr-code'],
].map(([id, label, kind, path, slug]) => ({
  id,
  label,
  kind,
  path,
  method: ['history', 'shop'].includes(kind) ? 'GET' : 'POST',
  verify: ['qr', 'file', 'base64', 'url'].includes(kind),
  wallet: id.startsWith('wallet-'),
  group:
    id === 'queue'
      ? 'Queue API'
      : kind === 'pay'
        ? 'พร้อมเพย์'
        : kind === 'shop' || kind === 'history'
          ? 'ข้อมูลย้อนหลังและร้านค้า'
          : id.startsWith('wallet-')
            ? 'TrueMoney'
            : 'ตรวจสลิปธนาคาร',
  docs:
    'https://slip2go.com/guide/api-documentation/' +
    (id === 'queue' ? 'queue-api/' : 'rest-api/') +
    slug,
}))

export function optionsFor(api) {
  if (!api.verify) return []
  const basic = [
    ['none', 'ตรวจสลิปอย่างเดียว'],
    ['duplicate', 'ตรวจสลิปซ้ำ'],
    ['date', 'ตรวจวันที่และเวลา'],
    ['amount', 'ตรวจจำนวนเงิน'],
  ]
  if (api.wallet)
    return [...basic, ['mobile', 'ตรวจเบอร์มือถือผู้รับ'], ['mismatch', 'เบอร์ผู้รับไม่ตรง']]
  return [
    ...basic,
    ['number', 'ตรวจเลขบัญชี'],
    ['name', 'ตรวจชื่อบัญชี'],
    ['type', 'ตรวจประเภทบัญชี'],
    ['all', 'ตรวจเลข ชื่อ และประเภทบัญชี'],
    ['mismatch', 'ข้อมูลบัญชีผู้รับไม่ตรง'],
  ]
}
export const demo = {
  qrCode: 'DEMO-SLIP-QR-199',
  imageUrl: 'https://example.invalid/demo-slip.png',
  imageBase64: 'data:image/png;base64,REVNTw==',
  referenceId: '00000000-0000-4000-8000-000000000199',
  accountNumber: '0000001234',
  accountNameTH: 'ร้านตัวอย่าง',
  accountNameEN: 'Demo Store',
  accountType: '01004',
  mobileNumber: '0800001234',
  amount: '199.00',
  date: '2026-12-22T10:30:00',
  promptPayCode: '0800001234',
  promptPayType: 'phone_number',
  accountName: 'ร้านตัวอย่าง',
}
export const comparison = [
  ['eq', 'เท่ากับ'],
  ['gte', 'มากกว่าหรือเท่ากับ'],
  ['lte', 'น้อยกว่าหรือเท่ากับ'],
]
export const payTypes = [
  ['phone_number', 'เบอร์โทรศัพท์'],
  ['citizen_id', 'เลขประจำตัวประชาชน / ผู้เสียภาษี'],
  ['e_wallet', 'รหัส E-Wallet'],
]
export const liveOrigin = 'https://connect.slip2go.com'
export const maxBytes = 5 * 1024 * 1024
