import catalogue from './catalog.json' with { type: 'json' }

export const { endpoints, demo, comparison, payTypes } = catalogue
export const maxBytes = 5 * 1024 * 1024
export function optionsFor(api) {
  if (!api.verify) return []
  return catalogue.rules[api.wallet ? 'wallet' : 'bank']
}
