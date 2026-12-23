import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

let worker: typeof import('../../worker/index').default
const append = vi.fn()

beforeAll(async function () {
  vi.stubEnv('VITE_ENABLE_ANALYTICS', 'true')
  vi.stubEnv('VITE_ANALYTICS_URL', 'https://umami.example.com/script.js')
  worker = (await import('../../worker/index')).default
})

afterEach(function () {
  vi.unstubAllGlobals()
})

const fetchResponse = function (country?: string) {
  const request = new Request('https://portal.example.com/')
  Object.assign(request, {
    cf: country === undefined ? undefined : { country },
  })
  const env = {
    ASSETS: {
      fetch: () =>
        Promise.resolve(
          new Response('<html><head></head><body></body></html>', {
            headers: { 'content-type': 'text/html' },
          }),
        ),
    },
  }
  vi.stubGlobal(
    'HTMLRewriter',
    class {
      on(_selector, handlers) {
        handlers.element({ append })
        return this
      }

      transform(response) {
        return response
      }
    },
  )
  return worker.fetch(request, env, {} as ExecutionContext)
}

describe('worker analytics eligibility', function () {
  it.each([
    ['US', true],
    ['DE', false],
    [undefined, false],
  ])(
    'applies the %s verdict to HTML and CSP',
    async function (country, allowed) {
      const response = await fetchResponse(country)
      const csp = response.headers.get('Content-Security-Policy')
      const directives = csp?.split(';') ?? []

      expect(append).toHaveBeenCalledWith(
        `<meta name="analytics-allowed" content="${allowed}" />`,
        { html: true },
      )
      expect(
        directives
          .find(directive => directive.trim().startsWith('script-src '))
          ?.includes('https://umami.example.com'),
      ).toBe(allowed)
      expect(
        directives
          .find(directive => directive.trim().startsWith('connect-src '))
          ?.includes('https://umami.example.com'),
      ).toBe(allowed)
    },
  )
})
