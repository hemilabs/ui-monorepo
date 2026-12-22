import * as Sentry from '@sentry/react'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'

const { sentEnvelopes } = vi.hoisted(() => ({ sentEnvelopes: [] as unknown[] }))

vi.mock('@sentry/react', async function (importOriginal) {
  const sentry = await importOriginal<typeof import('@sentry/react')>()

  return {
    ...sentry,
    init: options =>
      sentry.init({
        ...options,
        transport: () => ({
          flush: async () => true,
          async send(envelope: unknown) {
            sentEnvelopes.push(envelope)
            return { statusCode: 200 }
          },
        }),
      }),
  }
})

vi.stubEnv('VITE_SENTRY_DSN', 'https://public@example.com/1')
vi.stubEnv('VITE_SENTRY_FILTER_KEY_ID', '')
vi.stubEnv('VITE_SENTRY_RELEASE', 'portal@20261222_1')

beforeAll(async function () {
  await import('../instrument.ts')
  expect(Sentry.getClient()).toBeDefined()
})

afterAll(async function () {
  await Sentry.close(2_000)
  vi.unstubAllEnvs()
})

it('does not send anything to Sentry for a page load without errors', async function () {
  // eslint-disable-next-line no-console -- exercise the capture-console integration
  console.warn('A harmless warning')
  Sentry.captureException(new Error('rejected the request'))
  await Sentry.flush(2_000)
  await new Promise(resolve => setTimeout(resolve, 1_500))
  const visibilityState = Object.getOwnPropertyDescriptor(
    document,
    'visibilityState',
  )
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    value: 'hidden',
  })
  document.dispatchEvent(new Event('visibilitychange'))
  await Sentry.flush(2_000)
  if (visibilityState) {
    Object.defineProperty(document, 'visibilityState', visibilityState)
  } else {
    Reflect.deleteProperty(document, 'visibilityState')
  }

  expect(sentEnvelopes).toEqual([])
})

it('sends captured errors', async function () {
  sentEnvelopes.length = 0
  Sentry.captureException(new Error('An actual error'))
  await Sentry.flush(2_000)

  expect(sentEnvelopes).toHaveLength(1)
  expect(JSON.stringify(sentEnvelopes[0])).toContain('An actual error')
})
