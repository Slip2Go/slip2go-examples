import fixtures from './samples.json' with { type: 'json' }
import { demo } from '../public/catalog.mjs'

function compare(actual, expected, type) {
  return type === 'gte'
    ? actual >= expected
    : type === 'lte'
      ? actual <= expected
      : actual === expected
}
function matchesReceiver(expected) {
  return Object.entries(expected).every(([field, value]) => {
    if (field === 'accountNumber') {
      const pattern = value.replace(/[Xx]/g, '.')
      return new RegExp('^' + pattern + '$').test(demo.accountNumber)
    }
    return demo[field] === value
  })
}
function verify(rules, data, used) {
  if (!rules) return '200000'
  if (rules.checkDuplicate && used) return '200501'
  const { checkReceiver, checkAmount, checkDate } = rules
  if (checkReceiver && !checkReceiver.some(matchesReceiver)) return '200401'
  if (checkAmount && !compare(data.amount, Number(checkAmount.amount), checkAmount.type))
    return '200402'
  if (checkDate && !compare(Date.parse(data.dateTime), Date.parse(checkDate.date), checkDate.type))
    return '200403'
  return '200200'
}
function reply(code, data, wallet = false) {
  return {
    code,
    ...(wallet ? { type: 'truemoney-truemoney' } : {}),
    message: fixtures.messages[code],
    data,
  }
}
export function simulate(spec, form) {
  const { api, json, ref, rules } = spec
  const result = (response) => ({ http: 200, response })
  if (api.kind === 'shop') return result(reply('200001', fixtures.account))
  if (api.kind === 'history') return result(reply('200001', { ...fixtures.bank, referenceId: ref }))
  if (api.kind === 'pay') {
    const { accountName, amount } = json
    const qr =
      api.id === 'promptpay'
        ? { qrCode: 'DEMO-PROMPTPAY-' + amount }
        : { qrImageLink: 'https://example.invalid/demo-qr.png' }
    return result(reply('200', { ...qr, accountName, amount }))
  }
  const data = structuredClone(api.wallet ? fixtures.wallet : fixtures.bank)
  const code = verify(rules, data, form.get('used') === 'yes')
  if (api.id === 'queue') {
    const { referenceId, ...transaction } = data
    return {
      ...result(reply('200202', fixtures.queue)),
      callback: reply(code, { ...fixtures.queue, ...transaction }),
    }
  }
  return result(reply(code, data, api.wallet))
}
