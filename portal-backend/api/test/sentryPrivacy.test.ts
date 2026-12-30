/* eslint-disable camelcase -- Sentry event fields use snake_case */
import * as Sentry from '@sentry/node'
import { sentryPrivacyOptions } from 'sentry-privacy'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

const address = '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'
const hash = '88df016429689c079f3b2f6ad39fa052532c56795b733da78a91ebe6a713944b'
const ip = '203.0.113.42'
const header = 'synthetic-cloudflare-header'
type Envelope = Parameters<
  ReturnType<NonNullable<Sentry.NodeOptions['transport']>>['send']
>[0]

const events: Envelope[] = []

const transport = () => ({
  flush: async () => true,
  async send(envelope: Envelope) {
    events.push(envelope)
    return { statusCode: 200 }
  },
})

vi.mock('../src/redis.ts', () => ({
  createRedisCache: () => ({
    getPriceHistory: vi.fn(),
    getTokenPrices: vi.fn(),
  }),
}))

vi.mock('../src/subgraphs/subgraph.ts', function () {
  let sequence = 0
  async function fail() {
    sequence += 1
    throw new Error(`synthetic failure ${address} ${hash} ${sequence}`)
  }
  return {
    getBtcDeposit: fail,
    getBtcWithdrawals: fail,
    getEvmDeposits: fail,
    getEvmWithdrawals: fail,
    getLastIndexedBlock: fail,
    getLockedPositions: fail,
    getTotalStaked: fail,
    getWithdrawalProofAndClaim: fail,
  }
})

describe('Sentry route privacy', function () {
  let server: import('node:http').Server
  let baseUrl: string

  beforeAll(async function () {
    Sentry.init({
      ...sentryPrivacyOptions,
      dsn: 'https://public@example.invalid/1',
      transport,
    })
    // The client must be initialized before the Express app is imported.
    // eslint-disable-next-line node/no-unsupported-features/es-syntax
    const { app } = await import('../src/app.ts')
    server = app.listen(0, '127.0.0.1')
    await new Promise<void>(resolve => server.once('listening', resolve))
    const serverAddress = server.address()
    if (!serverAddress || typeof serverAddress === 'string') {
      throw new Error('Expected TCP server address')
    }
    baseUrl = `http://localhost:${serverAddress.port}`
  })

  afterAll(async function () {
    await Sentry.close()
    await new Promise<void>((resolve, reject) =>
      server.close(error => (error ? reject(error) : resolve())),
    )
  })

  it.each([
    `/subgraphs/1/deposits/${address}`,
    `/subgraphs/43111/withdrawals/${address}/evm`,
    `/subgraphs/43111/withdrawals/${address}/btc`,
    `/subgraphs/43111/locks/${address}`,
    `/subgraphs/43111/deposits/${hash}/btc`,
    `/subgraphs/1/hashedWithdrawals/0x${hash}`,
  ])('does not send request identifiers for %s', async function (path) {
    events.length = 0
    const response = await fetch(`${baseUrl}${path}?private=${ip}`, {
      headers: {
        'cf-connecting-ip': ip,
        'cf-ray': header,
        'host': 'api.example',
      },
    })
    expect(response.status).toBe(500)
    await Sentry.flush(5000)
    const eventItems = events
      .flatMap(([, items]) => items)
      .filter(([itemHeader]) => itemHeader.type === 'event')
    expect(eventItems).toHaveLength(1)
    const serialized = JSON.stringify(events)
    expect(serialized).toContain('synthetic failure <address> <hash>')
    expect(serialized).toContain(
      path
        .replace(address, '<address>')
        .replace(`0x${hash}`, '<hash>')
        .replace(hash, '<hash>'),
    )
    ;[
      address,
      hash,
      ip,
      header,
      '127.0.0.1',
      'cf-connecting-ip',
      'cf-ray',
    ].forEach(value => expect(serialized).not.toContain(value))
  })

  it('preserves the dynamic sampling context in the event envelope', async function () {
    events.length = 0
    const dynamicSamplingContext = {
      public_key: 'public',
      trace_id: '0123456789abcdef0123456789abcdef',
    }
    Sentry.captureEvent({
      message: 'synthetic trace test',
      sdkProcessingMetadata: { dynamicSamplingContext },
    })
    await Sentry.flush(5000)
    const eventEnvelope = events.find(([, items]) =>
      items.some(([itemHeader]) => itemHeader.type === 'event'),
    )
    expect(eventEnvelope?.[0].trace).toMatchObject(dynamicSamplingContext)
    expect(JSON.stringify(eventEnvelope?.[1])).not.toContain(
      'sdkProcessingMetadata',
    )
  })

  it('scrubs addresses from streamed request spans', async function () {
    await Sentry.close()
    Sentry.init({
      ...sentryPrivacyOptions,
      dsn: 'https://public@example.invalid/1',
      traceLifecycle: 'stream',
      tracesSampleRate: 1,
      transport,
    })
    events.length = 0
    const response = await fetch(`${baseUrl}/subgraphs/1/deposits/${address}`)
    expect(response.status).toBe(500)
    await Sentry.flush(5000)
    const spanItems = events
      .flatMap(([, items]) => items)
      .filter(([itemHeader]) => itemHeader.type === 'span')
      .flatMap(([, payload]) => payload.items)
    const requestSpan = spanItems.find(span =>
      span.attributes['url.full']?.value?.includes('/subgraphs/1/deposits/'),
    )
    expect(requestSpan).toBeDefined()
    expect(requestSpan.attributes['url.full'].value).toContain('<address>')
    expect(requestSpan.attributes['url.path'].value).toContain('<address>')
    expect(JSON.stringify(spanItems)).not.toContain(address)
  })

  it('scrubs addresses from static transaction events', async function () {
    await Sentry.close()
    Sentry.init({
      ...sentryPrivacyOptions,
      dsn: 'https://public@example.invalid/1',
      traceLifecycle: 'static',
      tracesSampleRate: 1,
      transport,
    })
    events.length = 0
    const response = await fetch(`${baseUrl}/subgraphs/1/deposits/${address}`)
    expect(response.status).toBe(500)
    await Sentry.flush(5000)
    const transactions = events
      .flatMap(([, items]) => items)
      .filter(([itemHeader]) => itemHeader.type === 'transaction')
    const serialized = JSON.stringify(transactions)
    expect(transactions.length).toBeGreaterThan(0)
    expect(serialized).toContain('<address>')
    expect(serialized).not.toContain(address)
  })

  it('does not collect headers, query parameters or user information', async function () {
    await Sentry.close()
    Sentry.init({
      dataCollection: sentryPrivacyOptions.dataCollection,
      dsn: 'https://public@example.invalid/1',
      transport,
    })
    events.length = 0
    const response = await fetch(
      `${baseUrl}/subgraphs/1/deposits/${address}?private=${ip}`,
      {
        headers: {
          'cf-connecting-ip': ip,
          'host': 'api.example',
          'x-privacy-test': header,
        },
      },
    )
    expect(response.status).toBe(500)
    await Sentry.flush(5000)
    const eventItems = events
      .flatMap(([, items]) => items)
      .filter(([itemHeader]) => itemHeader.type === 'event')
    expect(eventItems).toHaveLength(1)
    const event = eventItems[0][1]
    expect(event.request?.headers).toBeUndefined()
    expect(event.request?.query_string).toBeUndefined()
    expect(event.request?.url).not.toContain('?')
    expect(event.user?.ip_address).toBeUndefined()
    const serialized = JSON.stringify(event)
    ;[ip, header, '127.0.0.1', 'cf-connecting-ip', 'x-privacy-test'].forEach(
      value => expect(serialized).not.toContain(value),
    )
  })
})
