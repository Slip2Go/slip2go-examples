import { endpoints, optionsFor, demo, comparison, maxBytes, payTypes } from './catalog.mjs'
import banks from './banks.json' with { type: 'json' }

export class Invalid extends Error {}
export function ensure(ok, message) {
  if (!ok) throw new Invalid(message)
}
const text = (form, key) => (typeof form.get(key) === 'string' ? form.get(key).trim() : '')
function required(form, key) {
  const value = text(form, key)
  ensure(value, 'กรุณากรอก ' + key)
  return value
}
function amount(form) {
  const value = required(form, 'amount')
  ensure(
    /^\d{1,8}(\.\d{1,2})?$/.test(value) && Number(value) > 0,
    'ระบุจำนวนเงินมากกว่า 0 และทศนิยมไม่เกิน 2 ตำแหน่ง',
  )
  return Number(value).toFixed(2)
}

function condition(api, form) {
  const rule = required(form, 'rule')
  ensure(
    optionsFor(api).some(([key]) => key === rule),
    'เงื่อนไขนี้ใช้กับ API ที่เลือกไม่ได้',
  )
  if (rule === 'none') return
  if (rule === 'duplicate') return { checkDuplicate: true }
  if (rule === 'amount' || rule === 'date') {
    const type = required(form, 'operator')
    ensure(
      comparison.some(([key]) => key === type),
      'เลือกตัวเปรียบเทียบให้ถูกต้อง',
    )
    if (rule === 'amount') return { checkAmount: { type, amount: amount(form) } }
    const local = required(form, 'date')
    const date = new Date(local + '+07:00')
    ensure(
      /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(local) && Number.isFinite(date.getTime()),
      'กรุณาระบุวันที่และเวลาไทย',
    )
    ensure(
      new Date(date.getTime() + 7 * 3600000).toISOString().startsWith(local),
      'วันที่ไม่ถูกต้อง',
    )
    return { checkDate: { type, date: date.toISOString() } }
  }
  if (api.wallet) {
    const mobileNumber = required(form, 'mobileNumber')
    ensure(/^0\d{9}$/.test(mobileNumber), 'ใส่เบอร์มือถือผู้รับ 10 หลัก')
    return { checkReceiver: [{ mobileNumber }] }
  }
  const receiver = {}
  const all = rule === 'all' || rule === 'mismatch'
  if (all || rule === 'number') {
    const accountNumber = required(form, 'accountNumber').replace(/[-\s]/g, '')
    ensure(/^[0-9xX]+$/.test(accountNumber) && /\d/.test(accountNumber), 'ตรวจสอบเลขบัญชีอีกครั้ง')
    receiver.accountNumber = accountNumber
  }
  if (all || rule === 'name') {
    const language = required(form, 'nameField')
    ensure(['accountNameTH', 'accountNameEN'].includes(language), 'เลือกภาษาของชื่อบัญชี')
    receiver[language] = required(form, 'receiverName')
  }
  if (all || rule === 'type') {
    const accountType = required(form, 'accountType')
    ensure(
      banks.some(([id]) => id === accountType),
      'กรุณาเลือกประเภทบัญชี',
    )
    receiver.accountType = accountType
  }
  return { checkReceiver: [receiver] }
}

async function imageInput(form, mode) {
  let file = form.get('file')
  if (mode === 'test' && !file?.size)
    return new File(['DEMO'], 'demo-slip.png', { type: 'image/png' })
  ensure(
    file instanceof File && file.size > 0 && file.size <= maxBytes,
    'เลือกรูป PNG หรือ JPEG ขนาดไม่เกิน 5 MB',
  )
  const signature = Array.from(new Uint8Array(await file.slice(0, 8).arrayBuffer()), (x) =>
    x.toString(16).padStart(2, '0'),
  ).join('')
  const png = signature === '89504e470d0a1a0a'
  ensure(png || signature.startsWith('ffd8ff'), 'รับเฉพาะไฟล์ PNG หรือ JPEG')
  return new File([file], png ? 'slip.png' : 'slip.jpg', { type: png ? 'image/png' : 'image/jpeg' })
}

// Browser preview only. PHP validates the fields and builds the outgoing request independently.
export async function buildRequest(form) {
  const mode = required(form, 'mode')
  ensure(mode === 'test' || mode === 'live', 'กรุณาเลือก Test หรือ Live')
  const api = endpoints.find((x) => x.id === text(form, 'endpoint'))
  ensure(api, 'ไม่พบ API ที่เลือก')
  const spec = { api, mode, path: api.path, method: api.method }
  if (api.kind === 'shop') return spec
  if (api.kind === 'history') {
    const ref = required(form, 'referenceId')
    ensure(/^[A-Za-z0-9_-]{1,128}$/.test(ref), 'รหัสอ้างอิงไม่ถูกต้อง')
    return { ...spec, path: api.path.replace('{referenceId}', ref), ref }
  }
  if (api.kind === 'pay') {
    const promptPayType = required(form, 'promptPayType')
    const promptPayCode = required(form, 'promptPayCode').replace(/[\s-]/g, '')
    ensure(
      payTypes.some(([key]) => key === promptPayType) && /^\d+$/.test(promptPayCode),
      'ตรวจสอบข้อมูลพร้อมเพย์อีกครั้ง',
    )
    if (promptPayType === 'phone_number')
      ensure(/^0\d{9}$/.test(promptPayCode), 'กรอกเบอร์พร้อมเพย์ 10 หลัก')
    if (promptPayType === 'citizen_id')
      ensure(promptPayCode.length === 13, 'กรอกเลขประจำตัว 13 หลัก')
    return {
      ...spec,
      json: {
        promptPayCode,
        promptPayType,
        accountName: required(form, 'accountName'),
        amount: amount(form),
      },
    }
  }
  const rules = condition(api, form)
  if (api.kind === 'file') {
    const file = await imageInput(form, mode)
    const multipart = new FormData()
    multipart.set('file', file)
    // Both bank and TrueMoney image APIs expect the conditions directly in payload.
    if (rules) multipart.set('payload', JSON.stringify(rules))
    return { ...spec, rules, multipart }
  }
  const field = { qr: 'qrCode', url: 'imageUrl', base64: 'imageBase64' }[api.kind]
  const value = required(form, field)
  if (field === 'imageUrl') {
    ensure(
      URL.canParse(value) && ['https:', 'http:'].includes(new URL(value).protocol),
      'ใส่ URL รูปสลิปที่เปิดได้',
    )
  }
  if (field === 'imageBase64') {
    const encoded = value.replace(/^data:image\/(png|jpeg|jpg);base64,/i, '')
    ensure(/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) && encoded.length % 4 !== 1, 'ตรวจรูปแบบ Base64')
    ensure(
      Math.floor((encoded.replace(/=+$/, '').length * 3) / 4) <= maxBytes,
      'ภาพต้องมีขนาดไม่เกิน 5 MB',
    )
  }
  if (mode === 'live') ensure(value !== demo[field], 'กรุณาใส่ข้อมูลจริงสำหรับ Live')
  const payload = { [field]: value }
  if (rules) payload.checkCondition = rules
  return { ...spec, rules, json: { payload } }
}

export function preview(spec) {
  const { method, path, multipart, json } = spec
  let body = json
  if (multipart) {
    const file = multipart.get('file')
    body = { file: file.name + ' (binary)' }
    if (multipart.has('payload')) body.payload = multipart.get('payload')
  } else if (json?.payload?.imageBase64?.length > 140) {
    body = structuredClone(json)
    body.payload.imageBase64 = body.payload.imageBase64.slice(0, 90) + '…'
  }
  return {
    method,
    path,
    ...(body ? { contentType: multipart ? 'multipart/form-data' : 'application/json', body } : {}),
  }
}
