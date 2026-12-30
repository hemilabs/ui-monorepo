import * as Sentry from '@sentry/cloudflare'
import { sentryPrivacyOptions } from 'sentry-privacy'
import { describe, expect, it } from 'vitest'

const address = '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'
const hash = '88df016429689c079f3b2f6ad39fa052532c56795b733da78a91ebe6a713944b'
const visitorHeaders = {
  'cf-connecting-ip': '203.0.113.42',
  'cf-ray': 'synthetic-ray',
  'cookie': 'session=synthetic-cookie',
  'referer': 'https://synthetic-referer.example/',
  'user-agent': 'synthetic-user-agent',
}
const visitorLocation = {
  asOrganization: 'synthetic-organization',
  city: 'synthetic-city',
  latitude: '-34.90328',
  postalCode: 'synthetic-postal-code',
  timezone: 'America/Montevideo',
}

const sendRequest = async function (traceLifecycle, path) {
  const envelopes = []
  const pending = []
  const handler = Sentry.withSentry(
    () => ({
      ...sentryPrivacyOptions,
      cacheClient: false,
      dsn: 'https://public@example.invalid/1',
      traceLifecycle,
      tracesSampleRate: 1,
      transport: () => ({
        flush: async () => true,
        async send(envelope) {
          envelopes.push(envelope)
          return { statusCode: 200 }
        },
      }),
    }),
    {
      async fetch() {
        Sentry.captureException(new Error(`failure ${address} ${hash}`))
        return Response.json({ error: 'error' }, { status: 500 })
      },
    },
  )
  const request = new Request(`https://api.example${path}?private=query`, {
    headers: visitorHeaders,
  })
  Object.defineProperty(request, 'cf', { value: visitorLocation })

  await handler.fetch(
    request,
    {},
    { passThroughOnException() {}, waitUntil: p => pending.push(p) },
  )
  await Promise.all(pending)
  return envelopes
}

describe('Sentry request privacy', function () {
  it.each([
    ['static', 'transaction'],
    ['stream', 'span'],
  ])(
    'does not send visitor data with the %s trace lifecycle',
    async function (traceLifecycle, traceItemType) {
      const envelopes = await sendRequest(
        traceLifecycle,
        `/subgraphs/1/deposits/${address}`,
      )

      const itemTypes = envelopes.flatMap(([, items]) =>
        items.map(([itemHeader]) => itemHeader.type),
      )
      expect(itemTypes).toContain('event')
      expect(itemTypes).toContain(traceItemType)
      const serialized = JSON.stringify(envelopes)
      expect(serialized).toContain('failure <address> <hash>')
      expect(serialized).toContain('/subgraphs/1/deposits/<address>')
      ;[
        address,
        hash,
        'private=query',
        ...Object.values(visitorHeaders),
        ...Object.values(visitorLocation),
      ].forEach(value => expect(serialized).not.toContain(value))
    },
  )
})
