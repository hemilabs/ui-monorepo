import {
  ClaimDrawers,
  StakeDrawers,
} from 'app/[locale]/hemi-stake/_components/stakeDrawers'
import en from 'messages/en.json'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import { MemoryRouter } from 'react-router'
import { CollectAllRewardsDashboardStatus } from 'types/stakingDashboard'
import { IntlProvider } from 'use-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const drawer = vi.hoisted(() => ({ mode: 'staking' as string | undefined }))
const dashboard = vi.hoisted(() => ({ collect: {} as object }))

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
  useStakingDashboard: () => ({}),
}))
vi.mock('context/collectRewardsOperationContext', () => ({
  useCollectRewardsOperation: () => ({
    collectRewardsDashboardOperation: dashboard.collect,
  }),
}))
vi.mock('app/[locale]/hemi-stake/_components/stakeReview', () => ({
  StakeReview: () => <div>stake review</div>,
}))

const wrap = (drawers: React.ReactNode) => (
  <IntlProvider locale="en" messages={en}>
    <MemoryRouter>
      <NuqsTestingAdapter>{drawers}</NuqsTestingAdapter>
    </MemoryRouter>
  </IntlProvider>
)

const renderDrawers = (drawers: React.ReactNode) => render(wrap(drawers))

describe('ClaimDrawers', function () {
  beforeEach(function () {
    dashboard.collect = {}
  })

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

  it('should show the toast when the claim succeeds', async function () {
    drawer.mode = undefined
    dashboard.collect = {
      status: CollectAllRewardsDashboardStatus.COLLECT_TX_PENDING,
      transactionHash: `0x${'1'.repeat(64)}`,
    }
    const screen = await renderDrawers(<ClaimDrawers />)
    dashboard.collect = {
      status: CollectAllRewardsDashboardStatus.COLLECT_TX_CONFIRMED,
      transactionHash: `0x${'1'.repeat(64)}`,
    }
    await screen.rerender(wrap(<ClaimDrawers />))
    await expect
      .element(screen.getByText('Claim rewards successful'))
      .toBeVisible()
  })

  it('should not show the toast again on another page', async function () {
    drawer.mode = undefined
    dashboard.collect = {
      status: CollectAllRewardsDashboardStatus.COLLECT_TX_PENDING,
    }
    const firstPage = await renderDrawers(<ClaimDrawers />)
    dashboard.collect = {
      status: CollectAllRewardsDashboardStatus.COLLECT_TX_CONFIRMED,
      transactionHash: `0x${'1'.repeat(64)}`,
    }
    await firstPage.rerender(wrap(<ClaimDrawers />))
    await expect
      .element(firstPage.getByText('Claim rewards successful'))
      .toBeVisible()
    await firstPage.unmount()

    const screen = await renderDrawers(<ClaimDrawers />)
    // The toast closes by itself, so a polling assertion would wait it out
    expect(screen.getByText('Claim rewards successful').query()).toBeNull()
  })

  it('should show the toast when the claim fails', async function () {
    drawer.mode = undefined
    dashboard.collect = {
      status: CollectAllRewardsDashboardStatus.COLLECT_TX_PENDING,
    }
    const screen = await renderDrawers(<ClaimDrawers />)
    dashboard.collect = {
      status: CollectAllRewardsDashboardStatus.COLLECT_TX_FAILED,
    }
    await screen.rerender(wrap(<ClaimDrawers />))
    await expect.element(screen.getByText('Claim rewards failed')).toBeVisible()
  })
})

describe('StakeDrawers', function () {
  it('should open the stake drawer', async function () {
    drawer.mode = 'staking'
    const screen = await renderDrawers(<StakeDrawers />)
    await expect.element(screen.getByText('stake review')).toBeVisible()
  })
})
