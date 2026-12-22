import { test } from 'node:test'
import { createServer } from 'node:http'
import assert from 'node:assert/strict'
import { createApp } from '../server.mjs'
import { endpoints, demo, liveOrigin, optionsFor } from '../public/catalog.mjs'
import { buildRequest, preview } from '../public/request.mjs'
import { simulate } from '../src/test-mode.mjs'
import { live, settings } from '../src/live.mjs'

function makeForm(id, rule = 'none', changes = {}) {
  const form = new FormData()
  for (const [name, value] of Object.entries({
    ...demo,
    mode: 'test',
    endpoint: id,
    rule,
    operator: 'eq',
    used: 'yes',
    nameField: 'accountNameTH',
    receiverName: demo.accountNameTH,
    ...changes,
  }))
    form.set(name, value)
  return form
}
async function response(id, rule, changes) {
  const form = makeForm(id, rule, changes)
  return simulate(await buildRequest(form), form)
}

test('All 11 endpoints provide a suitable response and only Queue includes callback', async () => {
  assert.equal(new Set(endpoints.map((x) => x.id)).size, 11)
  for (const api of endpoints) {
    const value = await response(api.id)
    assert.equal(value.http, 200)
    assert.equal(
      value.response.code,
      api.id === 'queue' ? '200202' : api.verify ? '200000' : api.kind === 'pay' ? '200' : '200001',
    )
    if (api.id === 'queue') {
      assert.equal(value.callback.data.queueId, value.response.data.queueId)
      assert.equal(value.callback.code, '200000')
      assert.equal(value.callback.data.referenceId, undefined)
    } else assert.equal(value.callback, undefined)
  }
})

test('Every documented condition maps to a supported API and evaluates receipt data', async () => {
  for (const api of endpoints.filter((x) => x.verify)) {
    const cases = optionsFor(api)
    assert.equal(cases.length, api.wallet ? 6 : 9)
    for (const [rule] of cases) {
      const changes =
        rule === 'mismatch' ? { accountNumber: '0000009876', mobileNumber: '0800009876' } : {}
      const out = await response(api.id, rule, changes)
      const result = out.callback || out.response
      assert.equal(
        result.code,
        { none: '200000', duplicate: '200501', mismatch: '200401' }[rule] || '200200',
        api.id + ' ' + rule,
      )
    }
  }
})

test('Bank conditions select only the requested fields, account mismatch is data-driven', async () => {
  for (const [rule, keys] of Object.entries({
    number: ['accountNumber'],
    name: ['accountNameTH'],
    type: ['accountType'],
    all: ['accountNumber', 'accountNameTH', 'accountType'],
  })) {
    const spec = await buildRequest(makeForm('qr', rule))
    assert.deepEqual(Object.keys(spec.json.payload.checkCondition.checkReceiver[0]), keys)
  }
  for (const [rule, change] of [
    ['number', { accountNumber: '9876' }],
    ['type', { accountType: '01014' }],
    ['name', { receiverName: 'Other' }],
  ]) {
    assert.equal((await response('qr', rule, change)).response.code, '200401')
  }
  assert.equal((await response('qr', 'mismatch')).response.code, '200200')
  assert.equal(
    (await response('qr', 'name', { nameField: 'accountNameEN', receiverName: demo.accountNameEN }))
      .response.code,
    '200200',
  )
  assert.equal(
    (await response('wallet-file', 'mobile', { mobileNumber: '0800009876' })).response.code,
    '200401',
  )
  await assert.rejects(buildRequest(makeForm('wallet-qr', 'all')))
})

test('Amount, duplicate, Bangkok time and comparison operators', async () => {
  assert.equal((await response('qr', 'duplicate', { used: 'no' })).response.code, '200200')
  assert.equal((await response('qr', 'amount', { amount: '198.50' })).response.code, '200402')
  assert.equal(
    (await response('qr', 'amount', { amount: '198.50', operator: 'gte' })).response.code,
    '200200',
  )
  assert.equal(
    (await response('qr', 'amount', { amount: '200', operator: 'lte' })).response.code,
    '200200',
  )
  assert.equal(
    (await response('qr', 'date', { date: '2026-12-22T10:31', operator: 'gte' })).response.code,
    '200403',
  )
  assert.equal(
    (await response('qr', 'date', { date: '2026-12-22T10:31', operator: 'lte' })).response.code,
    '200200',
  )
  assert.equal(
    (await buildRequest(makeForm('image', 'date'))).rules.checkDate.date,
    '2026-12-22T03:30:00.000Z',
  )
  for (const amount of ['0', '-1', '1e3', '10.555'])
    await assert.rejects(buildRequest(makeForm('qr', 'amount', { amount })))
  await assert.rejects(buildRequest(makeForm('qr', 'date', { date: '2026-02-31T10:00' })))
})

test('Live generates real headers, methods and bodies for every endpoint, checked with an injected transport', async () => {
  const env = { SLIP2GO_REST_KEY: 'rest-test', SLIP2GO_QUEUE_KEY: 'queue-test' }
  for (const api of endpoints) {
    const form = makeForm(api.id, 'amount', {
      mode: 'live',
      origin: liveOrigin,
      qrCode: 'FIXTURE',
      imageUrl: 'https://example.invalid/test.png',
      imageBase64: 'aW1hZ2U=',
    })
    form.set(
      'file',
      new File([Buffer.from('89504e470d0a1a0a', 'hex')], 'test.png', { type: 'image/png' }),
    )
    const spec = await buildRequest(form)
    const out = await live(spec, form, env, async (url, init) => {
      assert.equal(url, liveOrigin + api.path.replace('{referenceId}', demo.referenceId))
      assert.equal(
        init.headers.Authorization,
        'Bearer ' + (api.id === 'queue' ? 'queue-test' : 'rest-test'),
      )
      assert.equal(init.method, api.method)
      assert.equal(init.redirect, 'error')
      if (api.method === 'GET') assert.equal(init.body, undefined)
      else if (api.kind === 'file') {
        assert(!init.headers['Content-Type'])
        assert.equal(init.body.get('file').type, 'image/png')
        assert.deepEqual(JSON.parse(init.body.get('payload')), {
          checkAmount: { type: 'eq', amount: '199.00' },
        })
      } else {
        const body = JSON.parse(init.body)
        if (api.kind === 'pay')
          assert.deepEqual(body, {
            promptPayCode: demo.promptPayCode,
            promptPayType: 'phone_number',
            accountName: demo.accountName,
            amount: demo.amount,
          })
        else {
          assert.equal(body.payload.checkCondition.checkAmount.type, 'eq')
          assert.ok(
            body.payload[{ qr: 'qrCode', url: 'imageUrl', base64: 'imageBase64' }[api.kind]],
          )
        }
      }
      return Response.json(
        { code: '401001', message: 'example', extra: { raw: true } },
        { status: 401 },
      )
    })
    assert.deepEqual(out, {
      http: 401,
      response: { code: '401001', message: 'example', extra: { raw: true } },
    })
    assert(!JSON.stringify(preview(spec)).includes('rest-test'))
  }
})

test('No conditions sends the bare image or QR', async () => {
  for (const id of ['image', 'wallet-file'])
    assert.equal((await buildRequest(makeForm(id))).multipart.has('payload'), false)
  for (const id of ['qr', 'wallet-qr', 'queue'])
    assert.deepEqual((await buildRequest(makeForm(id))).json, { payload: { qrCode: demo.qrCode } })
})

test('Reject invalid settings, missing keys and incorrect origins before sending', async () => {
  assert.throws(() => settings({ SLIP2GO_API_URL: 'https://not-allowed.invalid' }))
  const env = {}
  const form = makeForm('shop', 'none', { mode: 'live', origin: liveOrigin })
  const spec = await buildRequest(form)
  let calls = 0
  const send = () => {
    calls++
  }
  await assert.rejects(live(spec, form, env, send))
  for (const origin of [
    'http://connect.slip2go.com',
    'https://connect.slip2go.com.example.invalid',
    'https://connect.slip2go.com/api',
  ]) {
    form.set('origin', origin)
    form.set('key', 'localtest')
    await assert.rejects(live(spec, form, env, send))
  }
  assert.equal(calls, 0)
  await assert.rejects(buildRequest(makeForm('image', 'none', { mode: 'live' })))
  await assert.rejects(buildRequest(makeForm('history', 'none', { referenceId: '../' })))
})

test('Local HTTP bridge protects secrets, never sends Test requests, and returns the actual Live JSON', async (t) => {
  let sent = 0
  const app = createApp({
    delay: () => 0,
    env: { SLIP2GO_REST_KEY: 'only-on-server' },
    send: async (_url, opts) => {
      sent++
      assert.equal(opts.headers.Authorization, 'Bearer only-on-server')
      return Response.json({ code: '200001', data: { shopName: 'Local' } })
    },
  })
  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve))
  t.after(() => app.close())
  const origin = 'http://127.0.0.1:' + app.address().port
  const run = (form, site = origin) =>
    fetch(origin + '/run', {
      method: 'POST',
      headers: { Origin: site, 'X-Playground': '1' },
      body: form,
    })
  const cfg = await (await fetch(origin + '/settings')).json()
  assert.deepEqual(cfg, { rest: true, queue: false, origin: '' })
  assert.equal((await fetch(origin + '/.env')).status, 404)
  assert.equal((await run(makeForm('qr'), 'http://other.invalid')).status, 403)
  const sample = await (await run(makeForm('qr', 'amount'))).json()
  assert.equal(sample.response.code, '200200')
  assert.equal(sent, 0)
  const actual = await (
    await run(makeForm('shop', 'none', { origin: liveOrigin, mode: 'live' }))
  ).json()
  assert.equal(actual.response.data.shopName, 'Local')
  assert(!JSON.stringify(actual).includes('only-on-server'))
  assert.equal(sent, 1)
})

test('Live round trips through local HTTP for all 11 endpoints without contacting Connect', async (t) => {
  // Only the destination changes. Node serializes the actual headers, JSON and multipart bytes.
  const requests = new Map()
  const upstream = createServer(async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    requests.set(req.url, { headers: req.headers, method: req.method, bytes: Buffer.concat(chunks) })
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ code: 'example', data: { path: req.url } }))
  })
  async function listen(server) {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    t.after(() => server.close())
    return 'http://127.0.0.1:' + server.address().port
  }
  const local = await listen(upstream)
  const app = await listen(createApp({
    env: {},
    send(url, init) {
      const target = new URL(url)
      assert.equal(target.origin, liveOrigin)
      return fetch(local + target.pathname, init)
    },
  }))
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  )
  const inputs = {
    qrCode: 'SYNTHETIC-FIXTURE',
    imageBase64: png.toString('base64'),
    imageUrl: 'https://example.invalid/fixture.png',
  }
  const checkCondition = { checkAmount: { type: 'eq', amount: '199.00' } }
  await Promise.all(endpoints.map(async (api) => {
    const key = api.id === 'queue' ? 'fixture-queue' : 'fixture-rest'
    const form = makeForm(api.id, 'amount', { mode: 'live', origin: liveOrigin, key, ...inputs })
    if (api.kind === 'file') form.set('file', new File([png], 'test.png', { type: 'image/png' }))
    const res = await fetch(app + '/run', {
      method: 'POST',
      headers: { Origin: app, 'X-Playground': '1' },
      body: form,
    })
    assert.equal(res.status, 200, api.id)
    const result = await res.json()
    const path = api.path.replace('{referenceId}', demo.referenceId)
    assert.equal(result.mode, 'live')
    assert.equal(result.http, 200)
    assert.deepEqual(result.response, { code: 'example', data: { path } })
    assert(!JSON.stringify(result).includes(key))
    const { headers, method, bytes } = requests.get(path)
    assert.equal(headers.authorization, 'Bearer ' + key)
    assert.equal(method, api.method)
    if (method === 'GET') {
      assert.equal(bytes.length, 0)
      assert.equal(headers['content-type'], undefined)
    } else if (api.kind === 'file') {
      assert.match(headers['content-type'], /^multipart\/form-data; boundary=/)
      const data = await new Request(local, { method, headers, body: bytes }).formData()
      assert.deepEqual([...data.keys()].sort(), ['file', 'payload'])
      assert.deepEqual(JSON.parse(data.get('payload')), checkCondition)
      assert.equal(data.get('file').type, 'image/png')
      assert.deepEqual(Buffer.from(await data.get('file').arrayBuffer()), png)
    } else {
      assert.equal(headers['content-type'], 'application/json')
      const body = JSON.parse(bytes.toString('utf8'))
      if (api.kind === 'pay') {
        const { promptPayCode, promptPayType, accountName, amount } = demo
        assert.deepEqual(body, { promptPayCode, promptPayType, accountName, amount })
      } else {
        const field = { qr: 'qrCode', base64: 'imageBase64', url: 'imageUrl' }[api.kind]
        assert.deepEqual(body, { payload: { [field]: inputs[field], checkCondition } })
      }
    }
  }))
  assert.equal(requests.size, 11)
})
