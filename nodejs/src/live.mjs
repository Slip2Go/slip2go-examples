import { liveOrigin } from '../public/catalog.mjs'
import { ensure } from '../public/request.mjs'

export function settings(env) {
  const origin = (env.SLIP2GO_API_URL || '').trim().replace(/\/$/, '')
  ensure(
    !origin || /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.slip2go\.com$/.test(origin),
    'กรุณาตรวจสอบ SLIP2GO_API_URL ใน .env',
  )
  return { origin, rest: Boolean(env.SLIP2GO_REST_KEY), queue: Boolean(env.SLIP2GO_QUEUE_KEY) }
}

export async function live(spec, form, env = process.env, send = fetch) {
  ensure(spec.mode === 'live', 'ต้องเลือกโหมด Live')
  const allowed = settings(env).origin || liveOrigin
  const origin = String(form.get('origin') || '')
    .trim()
    .replace(/\/$/, '')
  ensure(origin === allowed, 'ใช้ URL ของ Slip2Go Connect ที่กำหนดไว้ โดยไม่เติม /api ต่อท้าย')
  const keyName = spec.api.id === 'queue' ? 'SLIP2GO_QUEUE_KEY' : 'SLIP2GO_REST_KEY'
  const key = String(form.get('key') || env[keyName] || '').trim()
  ensure(key && /^[!-~]+$/.test(key), 'ใส่ Secret Key ให้ตรงกับ API โดยไม่เติม Bearer')
  const headers = { Authorization: 'Bearer ' + key }
  if (spec.json) headers['Content-Type'] = 'application/json'
  const res = await send(origin + spec.path, {
    method: spec.method,
    headers,
    redirect: 'error',
    signal: AbortSignal.timeout(45000),
    body: spec.multipart ?? (spec.json ? JSON.stringify(spec.json) : undefined),
  })
  let response
  try {
    response = await res.json()
  } catch {
    return { http: res.status, error: 'Slip2Go ส่งคำตอบที่อ่านเป็น JSON ไม่ได้' }
  }
  return { http: res.status, response }
}
