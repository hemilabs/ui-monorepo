import { App } from 'app'
import { featureFlags } from 'app/featureFlags'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const { layout, page } = await vi.hoisted(async function () {
  const { createElement } = await import('react')
  const { Outlet } = await import('react-router')
  return {
    layout: (name: string) => ({ [name]: () => createElement(Outlet) }),
    page: (name: string, text: string) => ({
      [name]: () => createElement('p', null, text),
    }),
  }
})

vi.mock('app/featureFlags', () => ({
  featureFlags: { enableHemiEarnPage: true, enableHemiStakeCalculator: true },
}))
vi.mock('i18n/routing', () => ({ preferredLocale: () => 'en' }))
vi.mock('components/errorBoundary', () => ({
  ErrorBoundary: ({ children }) => children,
}))
vi.mock('components/error500', () => ({ UntranslatedError500: () => null }))

vi.mock('app/[locale]/layout', () => layout('LocaleLayout'))
vi.mock('app/[locale]/explore/layout', () => layout('ExploreLayout'))
vi.mock('app/[locale]/explore/page', () => page('ExplorePage', 'explore page'))
vi.mock('app/[locale]/get-started/layout', () => layout('GetStartedLayout'))
vi.mock('app/[locale]/get-started/page', () =>
  page('GetStartedPage', 'get started page'),
)
vi.mock('app/[locale]/hemi-earn/layout', () => layout('HemiEarnLayout'))
vi.mock('app/[locale]/hemi-earn/page', () =>
  page('HemiEarnPage', 'hemi earn page'),
)
vi.mock('app/[locale]/hemi-earn/vault/[shareAddress]/page', () =>
  page('VaultPage', 'vault page'),
)
vi.mock('app/[locale]/hemi-stake/analytics/page', () =>
  page('HemiStakeAnalyticsPage', 'hemi stake analytics page'),
)
vi.mock('app/[locale]/hemi-stake/estimator/page', () =>
  page('HemiStakeEstimatorPage', 'hemi stake estimator page'),
)
vi.mock('app/[locale]/hemi-stake/layout', () => layout('HemiStakeLayout'))
vi.mock('app/[locale]/hemi-stake/page', () =>
  page('HemiStakePage', 'hemi stake page'),
)
vi.mock('app/[locale]/not-found', () => page('NotFound', 'not found page'))
vi.mock('app/[locale]/page', () => page('HomePage', 'home page'))
vi.mock('app/[locale]/stake/dashboard/page', () =>
  page('StakeDashboardPage', 'stake dashboard page'),
)
vi.mock('app/[locale]/stake/layout', () => layout('StakeLayout'))
vi.mock('app/[locale]/tunnel/layout', () => layout('TunnelLayout'))
vi.mock('app/[locale]/tunnel/page', () => page('TunnelPage', 'tunnel page'))
vi.mock('app/[locale]/tunnel/transaction-history/page', () =>
  page('TransactionHistoryPage', 'transaction history page'),
)

const renderAt = function (url: string) {
  window.history.pushState({}, '', url)
  return render(<App />)
}

describe('App', function () {
  it.each([
    ['/en', 'home page'],
    ['/en/tunnel', 'tunnel page'],
    ['/en/tunnel/transaction-history', 'transaction history page'],
    ['/en/explore', 'explore page'],
    ['/en/get-started', 'get started page'],
    ['/en/hemi-earn', 'hemi earn page'],
    ['/en/hemi-earn/vault/0x123', 'vault page'],
    ['/en/stake/dashboard', 'stake dashboard page'],
    ['/en/hemi-stake', 'hemi stake page'],
    ['/en/hemi-stake/analytics', 'hemi stake analytics page'],
    ['/en/hemi-stake/estimator', 'hemi stake estimator page'],
    ['/en/unknown', 'not found page'],
  ])('should render %s', async function (url, text) {
    const screen = await renderAt(url)
    await expect.element(screen.getByText(text)).toBeVisible()
  })

  it.each([
    ['enableHemiEarnPage', '/en/hemi-earn'],
    ['enableHemiEarnPage', '/en/hemi-earn/vault/0x123'],
    ['enableHemiStakeCalculator', '/en/hemi-stake/estimator'],
  ] as const)(
    'should render not found when %s is off at %s',
    async function (flag, url) {
      featureFlags[flag] = false
      try {
        const screen = await renderAt(url)
        await expect.element(screen.getByText('not found page')).toBeVisible()
      } finally {
        featureFlags[flag] = true
      }
    },
  )

  it.each([
    ['/', '/en', 'home page'],
    ['/stake', '/en/stake/dashboard', 'stake dashboard page'],
    ['/en/stake', '/en/stake/dashboard', 'stake dashboard page'],
    ['/staking-dashboard', '/en/hemi-stake', 'hemi stake page'],
    ['/en/staking-dashboard', '/en/hemi-stake', 'hemi stake page'],
    ['/en/demos', '/en/explore', 'explore page'],
    ['/en/ecosystem', '/en/explore', 'explore page'],
    ['/en/Ecosystem', '/en/explore', 'explore page'],
  ])('should redirect %s to %s', async function (url, target, text) {
    const screen = await renderAt(url)
    await expect.element(screen.getByText(text)).toBeVisible()
    expect(window.location.pathname).toBe(target)
  })

  it('should keep the network when redirecting to home', async function () {
    const screen = await renderAt('/?networkType=testnet')
    await expect.element(screen.getByText('home page')).toBeVisible()
    expect(window.location.search).toBe('?networkType=testnet')
  })

  it('should keep the network when redirecting to explore', async function () {
    const screen = await renderAt('/en/ecosystem?networkType=testnet')
    await expect.element(screen.getByText('explore page')).toBeVisible()
    expect(window.location.search).toBe('?networkType=testnet')
  })
})
