import { Analytics } from 'app/[locale]/_components/analytics'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const { provider } = vi.hoisted(() => ({ provider: vi.fn() }))

vi.mock('components/lazyWithFallback', () => ({
  lazyWithFallback: () => () => null,
}))
vi.mock('components/umamiAnalyticsProvider', () => ({
  UmamiAnalyticsProvider(props) {
    provider(props)
    return props.children
  },
}))
vi.mock('use-intl', () => ({ useLocale: () => 'en' }))

afterEach(function () {
  document.querySelector('meta[name="analytics-allowed"]')?.remove()
  vi.unstubAllEnvs()
})

describe('Analytics', function () {
  it.each([
    ['true', 'true', true],
    ['false', 'true', false],
    ['missing', 'true', false],
    ['TRUE', 'true', false],
    ['true', 'false', false],
  ])(
    'uses analytics credentials with tag %s and flag %s only when allowed',
    async function (content, enabled, allowed) {
      vi.stubEnv('VITE_ENABLE_ANALYTICS', enabled)
      vi.stubEnv('VITE_ANALYTICS_URL', 'https://umami.example.com/script.js')
      vi.stubEnv('VITE_ANALYTICS_WEBSITE_ID', 'website-id')
      if (content !== 'missing') {
        const meta = document.createElement('meta')
        meta.name = 'analytics-allowed'
        meta.content = content
        document.head.append(meta)
      }

      await render(<Analytics>child</Analytics>)

      expect(provider).toHaveBeenCalled()
      expect(provider.mock.lastCall?.[0].src).toBe(
        allowed ? 'https://umami.example.com/script.js' : undefined,
      )
      expect(provider.mock.lastCall?.[0].websiteId).toBe(
        allowed ? 'website-id' : undefined,
      )
    },
  )
})
