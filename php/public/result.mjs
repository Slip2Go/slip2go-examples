const el = (id) => document.getElementById(id)
let copyTimer
function create(tag, text, cls) {
  const e = document.createElement(tag)
  e.textContent = text ?? ''
  if (cls) e.className = cls
  return e
}

function clear() {
  el('timing').textContent = ''
  el('codePanel').hidden = true
  el('summary').replaceChildren()
  el('status').replaceChildren()
  el('tabs').replaceChildren()
  el('json').textContent = ''
  clearTimeout(copyTimer)
  el('copy').textContent = 'คัดลอก'
}
function status(title, note, kind = 'info') {
  const box = el('status')
  box.className = kind
  const icon = create(
    'span',
    { info: '→', pending: '', ok: '✓', bad: '!', queue: '…' }[kind],
    'mark',
  )
  icon.setAttribute('aria-hidden', 'true')
  const div = create('div')
  div.append(create('b', title), create('p', note))
  box.replaceChildren(icon, div)
}
function row(key, value) {
  if (value === undefined || value === null || value === '') return
  const div = create('div', null, 'pair')
  div.append(create('span', key), create('b', value))
  el('summary').append(div)
}
function tab(name, object, active = false) {
  const button = create('button', name)
  button.type = 'button'
  button.setAttribute('aria-pressed', 'false')
  button.onclick = () => {
    clearTimeout(copyTimer)
    el('copy').textContent = 'คัดลอก'
    for (const b of el('tabs').children) b.setAttribute('aria-pressed', String(b === button))
    const code = el('json')
    const tokens = JSON.stringify(object, null, 2).split(
      /("(?:\\.|[^"\\\n])*"|\b(?:true|false|null|\d+(?:\.\d+)?)\b)/g,
    )
    code.replaceChildren(
      ...tokens.map((token, i) =>
        i % 2
          ? create(
              'span',
              token,
              !token.startsWith('"') ? 'number' : tokens[i + 1]?.startsWith(':') ? 'key' : 'value',
            )
          : token,
      ),
    )
    code.scrollTop = 0
  }
  el('tabs').append(button)
  el('codePanel').hidden = false
  if (active) button.onclick()
}
el('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(el('json').textContent)
    el('copy').textContent = 'คัดลอกแล้ว'
  } catch {
    window.getSelection().selectAllChildren(el('json'))
    el('copy').textContent = 'กด Ctrl+C'
  }
  clearTimeout(copyTimer)
  copyTimer = setTimeout(() => {
    el('copy').textContent = 'คัดลอก'
  }, 1600)
}

export function showRequest(request, note) {
  clear()
  if (!request) {
    status('รอข้อมูลคำขอ', note)
    return
  }
  status('พร้อมส่งคำขอ', 'ตรวจข้อมูลด้านล่าง แล้วกดส่งเพื่อดูผลสรุปและ JSON ที่ได้รับ')
  tab('Request', request, true)
}
export function showLoading(mode, api) {
  clear()
  status(
    mode === 'test' ? 'กำลังจำลองการส่งไปยัง Slip2Go' : 'กำลังส่งคำขอไปยัง Slip2Go',
    api.label,
    'pending',
  )
}
export function showError(message, http) {
  clear()
  status('ส่งคำขอไม่สำเร็จ', message, 'bad')
  row('HTTP', http)
}
const meanings = {
  200: 'สร้างข้อมูล QR สำเร็จ',
  200000: 'พบสลิป · ยังไม่ได้ตรวจเงื่อนไข',
  200001: 'ดึงข้อมูลสำเร็จ',
  200200: 'ผ่านเงื่อนไขที่ส่งตรวจ',
  200202: 'รับเข้าคิวแล้ว · ยังไม่ได้ผลตรวจ',
  200401: 'บัญชีผู้รับไม่ตรง',
  200402: 'จำนวนเงินไม่ตรง',
  200403: 'วันที่หรือเวลาไม่ตรง',
  200404: 'ไม่พบสลิป',
  200406: 'ไม่รองรับ QR นี้',
  200500: 'ตรวจพบความผิดปกติ',
  200501: 'พบสลิปซ้ำ',
  200502: 'ธนาคารหรือ TrueMoney ขัดข้อง',
  401001: 'ตรวจสอบ Secret Key อีกครั้ง',
}
const money = (n) =>
  Number(n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' บาท'
function account(person) {
  return [
    person?.account?.name,
    person?.bank?.name,
    person?.account?.mobileNumber || person?.account?.bank?.account,
  ]
    .filter(Boolean)
    .join(' · ')
}
function date(value) {
  const d = new Date(value)
  return Number.isFinite(d.getTime())
    ? d.toLocaleString('th-TH', {
        timeZone: 'Asia/Bangkok',
        dateStyle: 'medium',
        timeStyle: 'medium',
      })
    : value
}

export function showResult({ http, request, response, callback, mode }, api, elapsed) {
  clear()
  el('timing').textContent = 'HTTP ' + http + ' · ' + (elapsed / 1000).toFixed(2) + ' วินาที'
  const code = String(response?.code ?? '')
  const success =
    http >= 200 && http < 300 && ['200', '200000', '200001', '200200', '200202'].includes(code)
  const message = response?.message
  const description =
    code === '200202'
      ? mode === 'test'
        ? 'เลือกแท็บ Callback เพื่อดูผลตรวจจำลอง'
        : 'ผลจริงส่งไปยัง Webhook ที่ตั้งไว้ในระบบ'
      : message
  status(
    meanings[code] || (success ? 'สำเร็จ' : 'ตรวจสอบผลตอบกลับ'),
    [code, typeof description === 'string' ? description : ''].filter(Boolean).join(' · '),
    success ? (code === '200202' ? 'queue' : 'ok') : 'bad',
  )
  const d = response?.data || {}
  if (d.amount != null) row('จำนวนเงิน', money(d.amount))
  row('วันที่โอน (ไทย)', d.dateTime ? date(d.dateTime) : null)
  row('ผู้โอน', account(d.sender))
  row('ผู้รับ', account(d.receiver) || d.accountName)
  row('รหัสธุรกรรม', d.transRef || d.transactionId)
  row('รหัสอ้างอิง', d.referenceId)
  row('รหัสคิว', d.queueId)
  row('ชื่อร้าน', d.shopName)
  row('แพ็กเกจ', d.package)
  row('วันหมดอายุ', d.packageExpiredDate ? date(d.packageExpiredDate) : null)
  row('โทเคนคงเหลือ', d.tokenRemaining)
  row('โควตา QR คงเหลือ', d.quotaQrRemaining)
  row('เครดิตคงเหลือ', d.creditRemaining)
  row('ข้อความ QR', d.qrCode)
  row('ลิงก์ภาพ QR', d.qrImageLink)
  if (api.kind === 'pay' && success)
    row(
      'หมายเหตุ',
      mode === 'test'
        ? 'ข้อมูลจำลอง ใช้ชำระเงินจริงไม่ได้'
        : 'สร้าง QR แล้ว ยังไม่ได้ยืนยันการชำระ',
    )
  if (callback) row('ผล Callback จำลอง', callback.code + ' · ' + meanings[callback.code])
  tab('Response', response, true)
  if (callback) tab('Callback', callback)
  tab('Request', request)
}
