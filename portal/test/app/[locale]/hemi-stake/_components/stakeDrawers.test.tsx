import {
  ClaimDrawers,
  StakeDrawers,
} from 'app/[locale]/hemi-stake/_components/stakeDrawers'
import en from 'messages/en.json'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const drawer = vi.hoisted(() => ({ mode: 'staking' }))

vi.mock(
  'app/[locale]/hemi-stake/_hooks/useDrawerStakingQueryString',
  async importOriginal => ({
    ...(await importOriginal<object>()),
    useDrawerStakingQueryString: () => ({
      drawerMode: drawer.mode,
      setDrawerQueryString: vi.fn(),
    }),
  }),
)
vi.mock('app/[locale]/hemi-stake/_context/stakingDashboardContext', () => ({
  useStakingDashboard: () => ({ collectRewardsDashboardOperation: {} }),
}))
vi.mock('app/[locale]/hemi-stake/_components/stakeReview', () => ({
  StakeReview: () => <div>stake review</div>,
}))

const renderDrawers = (drawers: React.ReactNode) =>
  render(
    <IntlProvider locale="en" messages={en}>
      {drawers}
    </IntlProvider>,
  )

describe('ClaimDrawers', function () {
  it('should open the claim drawer', async function () {
    drawer.mode = 'claimingRewards'
    const screen = await renderDrawers(<ClaimDrawers />)
    await expect.element(screen.getByText('stake review')).toBeVisible()
  })

  it('should not open the stake drawer', async function () {
    drawer.mode = 'staking'
    const screen = await renderDrawers(<ClaimDrawers />)
    await expect
      .element(screen.getByText('stake review'))
      .not.toBeInTheDocument()
  })
})

describe('StakeDrawers', function () {
  it('should open the stake drawer', async function () {
    drawer.mode = 'staking'
    const screen = await renderDrawers(<StakeDrawers />)
    await expect.element(screen.getByText('stake review')).toBeVisible()
  })
})
