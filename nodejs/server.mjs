import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'
import { buildRequest, preview, ensure, Invalid } from './public/request.mjs'
import { simulate } from './src/test-mode.mjs'
import { live, settings } from './src/live.mjs'

const assets = new Set([
  '/index.html',
  '/app.mjs',
  '/catalog.mjs',
  '/request.mjs',
  '/result.mjs',
  '/style.css',
  '/banks.json',
  '/logo.svg',
])
const types = {
  html: 'text/html; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  svg: 'image/svg+xml',
  json: 'application/json; charset=utf-8',
}
const headers = {
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
}

async function parseForm(req) {
  const type = req.headers['content-type'] || ''
  ensure(type.startsWith('multipart/form-data;'), 'ข้อมูลคำขอไม่ถูกต้อง')
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    ensure(size <= 8 * 1024 * 1024, 'ข้อมูลใหญ่เกิน 8 MB')
    chunks.push(chunk)
  }
  try {
    return await new Request('http://localhost/', {
      method: 'POST',
      headers: { 'Content-Type': type },
      body: Buffer.concat(chunks),
    }).formData()
  } catch {
    throw new Invalid('อ่านฟอร์มไม่ได้ กรุณาตรวจสอบข้อมูล')
  }
}

export function createApp({
  env = process.env,
  send = fetch,
  delay = () => 1000 + Math.floor(Math.random() * 1800),
} = {}) {
  const config = settings(env)
  return createServer(async (req, res) => {
    function json(status, data) {
      res.writeHead(status, { ...headers, 'Content-Type': types.json })
      res.end(JSON.stringify(data))
    }
    try {
      const host = req.headers.host
      const port = req.socket.localPort
      if (!['127.0.0.1:' + port, 'localhost:' + port].includes(host))
        return json(403, { error: 'Local only' })
      const path = req.url === '/' ? '/index.html' : req.url
      if (req.method === 'GET' && assets.has(path)) {
        const file = await readFile(new URL('./public' + path, import.meta.url))
        res.writeHead(200, { ...headers, 'Content-Type': types[path.split('.').pop()] })
        return res.end(file)
      }
      if (req.method === 'GET' && path === '/settings') return json(200, config)
      if (req.method !== 'POST' || path !== '/run') return json(404, { error: 'Not found' })
      if (req.headers.origin !== 'http://' + host || req.headers['x-playground'] !== '1')
        return json(403, { error: 'Local only' })
      const form = await parseForm(req)
      const spec = await buildRequest(form)
      const start = performance.now()
      const result = spec.mode === 'test' ? simulate(spec, form) : await live(spec, form, env, send)
      // Never substitute synthetic responses for failed Live requests.
      const remaining = (spec.mode === 'test' ? delay() : 1000) - (performance.now() - start)
      if (remaining > 0) await wait(remaining)
      json(200, { mode: spec.mode, request: preview(spec), ...result })
    } catch (error) {
      if (error instanceof Invalid) return json(400, { error: error.message })
      json(502, {
        error:
          error.name === 'TimeoutError'
            ? 'รอเกิน 45 วินาที กรุณาตรวจสอบประวัติก่อนส่งซ้ำ'
            : 'เชื่อมต่อไม่ได้ กรุณาตรวจสอบการเชื่อมต่อและประวัติก่อนส่งซ้ำ',
      })
    }
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = new URL('./.env', import.meta.url)
  if (existsSync(file)) process.loadEnvFile(fileURLToPath(file))
  const port = Number(process.env.PORT || 3391)
  createApp().listen(port, '127.0.0.1', () => console.log('Slip2Go API • http://127.0.0.1:' + port))
}
