import { ClaimAllRewards } from 'app/[locale]/hemi-stake/_components/stakeTable/claimAllRewards'
import en from 'messages/en.json'
import { IntlProvider } from 'use-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const state = vi.hoisted(() => ({
  isCollecting: false,
  positionsWithRewards: [] as unknown[],
}))

vi.mock('app/[locale]/hemi-stake/_hooks/usePositionsWithRewards', () => ({
  usePositionsWithRewards: () => ({
    positionsWithRewards: state.positionsWithRewards,
    tokenIds: [],
  }),
}))
vi.mock('app/[locale]/hemi-stake/_hooks/useCollectAllRewards', () => ({
  useCollectRewards: () => ({ mutate: vi.fn() }),
  useIsCollectingRewards: () => state.isCollecting,
}))
vi.mock('app/[locale]/hemi-stake/_hooks/useRewardsPaused', () => ({
  useRewardsPaused: () => ({ isBlocked: false, isPaused: false }),
}))
vi.mock('app/[locale]/hemi-stake/_hooks/useDrawerStakingQueryString', () => ({
  useDrawerStakingQueryString: () => ({ setDrawerQueryString: vi.fn() }),
}))
vi.mock('app/[locale]/hemi-stake/_context/stakingDashboardContext', () => ({
  useStakingDashboard: () => ({}),
}))

const renderButton = () =>
  render(
    <IntlProvider locale="en" messages={en}>
      <ClaimAllRewards positions={[]} />
    </IntlProvider>,
  )

describe('ClaimAllRewards', function () {
  beforeEach(function () {
    state.isCollecting = false
  })

  it('should hide with a single position to claim', async function () {
    state.positionsWithRewards = [{}]
    const screen = await renderButton()
    await expect
      .element(screen.getByRole('button', { name: 'Claim all rewards' }))
      .not.toBeInTheDocument()
  })

  it('should show with two positions to claim', async function () {
    state.positionsWithRewards = [{}, {}]
    const screen = await renderButton()
    await expect
      .element(screen.getByRole('button', { name: 'Claim all rewards' }))
      .toBeVisible()
  })

  it('should stay while claiming', async function () {
    state.isCollecting = true
    state.positionsWithRewards = []
    const screen = await renderButton()
    await expect
      .element(screen.getByRole('button', { name: 'Claiming...' }))
      .toBeVisible()
  })
})
