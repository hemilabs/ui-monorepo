import { ClaimRewardsFailedToast } from 'app/[locale]/hemi-stake/_components/claimRewardsFailedToast'
import en from 'messages/en.json'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import { MemoryRouter } from 'react-router'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

vi.mock('hooks/useNetworkType', () => ({
  defaultNetworkType: 'mainnet',
  useNetworkType: () => ['mainnet', vi.fn()],
}))

const renderToast = (path: string) =>
  render(
    <IntlProvider locale="en" messages={en}>
      <MemoryRouter initialEntries={[path]}>
        <NuqsTestingAdapter>
          <ClaimRewardsFailedToast />
        </NuqsTestingAdapter>
      </MemoryRouter>
    </IntlProvider>,
  )

describe('ClaimRewardsFailedToast', function () {
  it.each([
    ['/en', '/en?drawerMode=claimingRewards'],
    ['/en/hemi-stake', '/en/hemi-stake?drawerMode=claimingRewards'],
  ])('should open the claim drawer on %s', async function (path, expectedHref) {
    const screen = await renderToast(path)
    await expect
      .element(screen.getByRole('link', { name: 'View details' }))
      .toHaveAttribute('href', expectedHref)
  })
})
