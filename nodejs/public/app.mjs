import { endpoints, optionsFor, demo, comparison, payTypes } from './catalog.mjs'
import banks from './banks.json' with { type: 'json' }
import { buildRequest, preview } from './request.mjs'
import { showRequest, showResult, showError, showLoading } from './result.mjs'

const el = (id) => document.getElementById(id)
const form = el('play')
let mode = 'test'
let api = endpoints[0]
let busy = false
let version = 0
let config = { rest: false, queue: false, origin: '' }
const test = () => mode === 'test'

function node(tag, text) {
  const item = document.createElement(tag)
  if (text !== undefined) item.textContent = text
  return item
}
function control(parent, caption, name, input) {
  const label = node('label', caption)
  input.id = name
  input.name = name
  input.required = true
  label.append(input)
  parent.append(label)
  return input
}
function field(parent, caption, name, kind = 'text', example = demo[name], placeholder = '') {
  const input = node(kind === 'textarea' ? 'textarea' : 'input')
  if (kind !== 'textarea') input.type = kind
  input.autocomplete = 'off'
  input.spellcheck = false
  input.placeholder = placeholder
  if (test() && example !== undefined && kind !== 'file') input.value = example
  return control(parent, caption, name, input)
}
function select(parent, caption, name, choices, selected) {
  const input = node('select')
  for (const [value, title] of choices) input.add(new Option(title, value))
  if (selected) input.value = selected
  return control(parent, caption, name, input)
}
function note(parent, value) {
  parent.append(node('small', value))
}

const icons = {
  qr: 'M3 3h6v6H3z M15 3h6v6h-6z M3 15h6v6H3z M15 15h2v2h-2z M21 15v6h-6',
  file: 'M4 4h16v16H4z M4 16l5-6 4 5 2-2 5 5 M16 8h.1',
  base64: 'M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18',
  url: 'M10 14l4-4 M8 10l-3 3a4 4 0 0 0 6 6l3-3 M16 14l3-3a4 4 0 0 0-6-6l-3 3',
  history: 'M3 12a9 9 0 1 0 2-6L3 9 M3 4v5h5 M12 7v5l3 2',
  shop: 'M3 10v11h18V10M2 9l2-6h16l2 6a3 3 0 0 1-5 2 3 3 0 0 1-5 0 3 3 0 0 1-5 0 3 3 0 0 1-5-2ZM9 21v-6h6v6',
  queue: 'M2 5h5v5H2z M10 5h5v5h-5z M18 5h4v5h-4z M3 17h17 M17 14l3 3-3 3',
}
function buildMenu() {
  let group
  for (const entry of endpoints) {
    if (group?.label !== entry.group) {
      group = node('optgroup')
      group.label = entry.group
      el('mobileApi').append(group)
      el('menu').append(node('h3', entry.group))
    }
    group.append(new Option(entry.label, entry.id))
    const button = node('button')
    button.type = 'button'
    button.dataset.api = entry.id
    const icon =
      icons[entry.id] || icons[entry.kind] || icons[entry.id === 'promptpay' ? 'qr' : 'url']
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', '0 0 24 24')
    svg.setAttribute('aria-hidden', 'true')
    const path = document.createElementNS(svg.namespaceURI, 'path')
    path.setAttribute('d', icon)
    svg.append(path)
    button.append(svg, node('span', entry.label))
    button.onclick = () => choose(entry.id)
    el('menu').append(button)
  }
}
function connection() {
  const isQueue = api.id === 'queue'
  const hasKey = isQueue ? config.queue : config.rest
  el('connection').hidden = test()
  el('origin').required = !test()
  el('origin').disabled = test()
  el('key').disabled = test()
  el('key').required = !test() && !hasKey
  el('keyLabel').textContent = (isQueue ? 'Queue' : 'REST') + ' Secret Key'
  el('key').placeholder = hasKey ? 'ใช้คีย์จาก .env' : 'ใส่เฉพาะคีย์ ไม่ต้องเติม Bearer'
  el('connectionNote').textContent =
    'กรอก URL จากระบบโดยไม่เติม /api ต่อท้าย ใช้คีย์ในหน้านี้เฉพาะเครื่องของคุณ หรือกำหนดใน .env'
  el('notice').textContent = test()
    ? 'ใช้ข้อมูลจำลองในเครื่อง ไม่ใช้คีย์และไม่หักโควตา'
    : 'ส่งข้อมูลจริงผ่าน Node.js ไปยัง Slip2Go Connect การเรียก API อาจใช้โควตา'
  el('source').textContent = test() ? 'Test' : 'Live'
}
function switchMode(next) {
  if (next === mode || busy) return
  const rule = el('rule')?.value
  mode = next
  document.body.classList.toggle('live', !test())
  for (const button of el('modes').children)
    button.setAttribute('aria-pressed', String(mode === button.dataset.mode))
  el('key').value = ''
  el('origin').value = test() ? '' : config.origin
  choose(api.id, rule)
}

function drawFields(rule) {
  const parent = el('fields')
  parent.replaceChildren()
  if (api.kind === 'qr') {
    field(
      parent,
      'ข้อความ QR Code บนสลิป',
      'qrCode',
      'textarea',
      demo.qrCode,
      'วางข้อความที่อ่านได้จาก QR บนสลิป',
    )
  } else if (api.kind === 'file') {
    const input = field(parent, 'ไฟล์รูปสลิป', 'file', 'file')
    input.accept = 'image/png,image/jpeg'
    input.required = !test()
    note(parent, 'PNG หรือ JPEG ไม่เกิน 5 MB' + (test() ? ' · เว้นว่างเพื่อใช้ demo-slip.png' : ''))
  } else if (api.kind === 'base64') {
    field(
      parent,
      'รูปสลิปในรูปแบบ Base64',
      'imageBase64',
      'textarea',
      demo.imageBase64,
      'data:image/png;base64,…',
    )
  } else if (api.kind === 'url') {
    field(parent, 'ลิงก์ภาพสลิป', 'imageUrl', 'url', demo.imageUrl, 'https://…')
  } else if (api.kind === 'history') {
    field(parent, 'รหัสอ้างอิงสลิป (referenceId)', 'referenceId')
  } else if (api.kind === 'shop') {
    note(parent, 'ดึงข้อมูลร้านค้า แพ็กเกจ และโควตาคงเหลือ คำขอ GET นี้ไม่ต้องส่งข้อมูลเพิ่มเติม')
  } else if (api.kind === 'pay') {
    select(parent, 'ประเภทพร้อมเพย์', 'promptPayType', payTypes)
    field(parent, 'หมายเลขพร้อมเพย์', 'promptPayCode', 'tel')
    field(parent, 'ชื่อบัญชี', 'accountName')
    field(parent, 'จำนวนเงิน (บาท)', 'amount').inputMode = 'decimal'
  }
  if (api.verify) select(parent, 'เงื่อนไขการตรวจ', 'rule', optionsFor(api), rule)
  drawRule()
}

function drawRule() {
  const parent = el('condition')
  parent.replaceChildren()
  const rule = el('rule')?.value
  if (rule === 'duplicate' && test())
    select(parent, 'สถานการณ์จำลอง', 'used', [
      ['yes', 'สลิปนี้เคยใช้แล้ว'],
      ['no', 'สลิปนี้ยังไม่เคยใช้'],
    ])
  if (rule === 'date' || rule === 'amount') {
    select(parent, 'ตัวเปรียบเทียบ', 'operator', comparison)
    if (rule === 'date')
      field(parent, 'วันที่และเวลาโอน (เวลาไทย)', 'date', 'datetime-local').step = '1'
    else field(parent, 'ยอดที่ต้องการตรวจ (บาท)', 'amount').inputMode = 'decimal'
  }
  const mismatch = rule === 'mismatch'
  const all = rule === 'all' || mismatch
  if (api.wallet) {
    if (rule === 'mobile' || mismatch)
      field(
        parent,
        'เบอร์มือถือผู้รับ',
        'mobileNumber',
        'tel',
        mismatch ? '0800009876' : demo.mobileNumber,
      )
  } else if (api.verify) {
    if (all || rule === 'number')
      field(
        parent,
        'เลขบัญชีผู้รับ',
        'accountNumber',
        'text',
        mismatch ? '0000009876' : demo.accountNumber,
      )
    if (all || rule === 'name') {
      select(parent, 'ภาษาของชื่อบัญชี', 'nameField', [
        ['accountNameTH', 'ชื่อภาษาไทย'],
        ['accountNameEN', 'ชื่อภาษาอังกฤษ'],
      ])
      field(parent, 'ชื่อบัญชีผู้รับ', 'receiverName', 'text', demo.accountNameTH)
    }
    if (all || rule === 'type') {
      const bank = select(
        parent,
        'ประเภทบัญชีผู้รับ',
        'accountType',
        banks.map(([code, title]) => [code, code + ' · ' + title]),
        test() ? demo.accountType : null,
      )
      if (!test()) {
        bank.prepend(new Option('เลือกประเภทบัญชี', ''))
        bank.value = ''
      }
    }
  }
  if (mismatch)
    note(
      parent,
      test()
        ? 'ตั้งตัวอย่างให้เลขผู้รับต่างจากสลิป ลองแก้ให้ตรงเพื่อเปรียบเทียบได้'
        : 'ระบุบัญชีที่ต้องการทดสอบด้วยตัวเอง ผลขึ้นอยู่กับข้อมูลที่ Slip2Go ตรวจพบ',
    )
}

function choose(id, rule) {
  if (busy) return
  if ((api.id === 'queue') !== (id === 'queue')) el('key').value = ''
  api = endpoints.find((x) => x.id === id)
  el('mobileApi').value = id
  for (const b of el('menu').querySelectorAll('button'))
    b.setAttribute('aria-pressed', String(b.dataset.api === id))
  el('method').textContent = api.method
  el('path').textContent = api.path
  el('docs').href = api.docs
  connection()
  drawFields(rule)
  const sample = el('sample')
  sample.replaceChildren()
  sample.hidden = !test() || !api.verify
  if (!sample.hidden) {
    sample.append(node('b', 'สลิปตัวอย่าง · 199.00 บาท'), node('p', '22 ธ.ค. 2569 · 10:30 น.'))
    sample.append(
      node('p', api.wallet ? 'TrueMoney · 0800001234' : 'ร้านตัวอย่าง · กสิกรไทย · 0000001234'),
    )
  }
  el('actionText').textContent =
    api.id === 'queue'
      ? 'ส่งเข้าคิว'
      : api.verify
        ? 'ส่งตรวจสลิป'
        : api.kind === 'pay'
          ? api.id === 'promptpay'
            ? 'สร้าง PromptPay QR'
            : 'สร้างลิงก์รูป QR'
          : 'ดึงข้อมูล'
  el('tip').textContent = test()
    ? api.verify
      ? 'Test ใช้สลิปตัวอย่างเสมอ ไม่อ่านข้อมูลจากภาพจริง'
      : 'ใช้ข้อมูลตัวอย่าง ไม่มีการทำรายการจริง'
    : 'Live จะส่งคำขอจริงเมื่อกดปุ่ม'
  refreshPreview()
}

function formData() {
  const data = new FormData(form)
  data.set('mode', mode)
  data.set('endpoint', api.id)
  return data
}

async function refreshPreview() {
  const sequence = ++version
  const data = formData()
  data.delete('key')
  try {
    const spec = await buildRequest(data)
    if (version === sequence) showRequest(preview(spec))
  } catch (err) {
    if (version === sequence) showRequest(null, err.message)
  }
}
function lock(state) {
  busy = state
  el('controls').disabled = state
  if (state) {
    el('actionText').dataset.ready = el('actionText').textContent
    el('actionText').textContent = 'กำลังส่งคำขอ…'
  } else el('actionText').textContent = el('actionText').dataset.ready
  for (const b of el('modes').children) b.disabled = state
  el('output').setAttribute('aria-busy', String(state))
  el('run').classList.toggle('loading', state)
}
async function submit(event) {
  event.preventDefault()
  if (busy) return
  const data = formData()
  ++version
  lock(true)
  const start = performance.now()
  try {
    await buildRequest(data)
    showLoading(mode, api)
    if (window.innerWidth < 900 || el('output').getBoundingClientRect().top < 0) {
      el('output').scrollIntoView({
        block: 'start',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      })
    }
    const res = await fetch('/run', {
      method: 'POST',
      headers: { 'X-Playground': '1' },
      body: data,
    })
    const result = await res.json()
    if (result.error) showError(result.error, result.http)
    else showResult(result, api, Math.round(performance.now() - start))
  } catch (err) {
    showError(
      err.name === 'Error'
        ? err.message
        : 'เชื่อมต่อเซิร์ฟเวอร์ในเครื่องไม่ได้ กรุณาตรวจสอบก่อนส่งซ้ำ',
    )
  } finally {
    lock(false)
    if (window.innerWidth < 900) el('output').scrollIntoView({ block: 'start' })
  }
}

buildMenu()
form.onsubmit = submit
form.oninput = (event) => {
  const id = event.target.id
  if (id === 'mobileApi') return
  if (id === 'rule') drawRule()
  if (id === 'nameField') el('receiverName').value = test() ? demo[el('nameField').value] : ''
  if (id === 'promptPayType')
    el('promptPayCode').value = test()
      ? { phone_number: '0800001234', citizen_id: '0000000000000', e_wallet: '000000000000000' }[
          event.target.value
        ]
      : ''
  refreshPreview()
}
el('mobileApi').onchange = (e) => choose(e.target.value)
el('reset').onclick = () => {
  el('key').value = ''
  el('origin').value = test() ? '' : config.origin
  choose(api.id)
}
for (const b of el('modes').children) b.onclick = () => switchMode(b.dataset.mode)
choose(api.id)
try {
  config = await (await fetch('/settings')).json()
  if (!test() && !el('origin').value) el('origin').value = config.origin
  connection()
} catch {
  showError('กรุณารันตัวอย่างด้วย Node.js แล้วเปิดจาก localhost')
}
