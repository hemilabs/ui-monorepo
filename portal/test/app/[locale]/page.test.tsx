import { HomePage } from 'app/[locale]/page'
import { CollectRewardsOperationProvider } from 'context/collectRewardsOperationContext'
import { useHemi } from 'hooks/useHemi'
import en from 'messages/en.json'
import { hemiMainnet } from 'networks/hemiMainnet'
import { MemoryRouter } from 'react-router'
import { IntlProvider } from 'use-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const network = vi.hoisted(() => ({ type: 'mainnet' }))
const wallet = vi.hoisted(() => ({
  address: '0x1111111111111111111111111111111111111111',
  status: 'connected',
}))
const stake = vi.hoisted(() => ({
  chainIds: [] as number[],
  collect: vi.fn(),
  positionsWithRewards: [] as unknown[],
}))

const loaded = (data: unknown) => ({
  data,
  fetchStatus: 'idle',
  isPending: false,
  status: 'success',
})
const disabled = {
  data: undefined,
  fetchStatus: 'idle',
  isPending: true,
  status: 'pending',
}

const queries = vi.hoisted(() => ({
  prices: undefined as unknown,
}))

vi.mock('hooks/useNetworkType', () => ({
  defaultNetworkType: 'mainnet',
  useNetworkType: () => [network.type, vi.fn()],
}))
vi.mock('hooks/useTokenPrices', () => ({
  useTokenPrices: () => queries.prices,
}))
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({}) }))
vi.mock('wagmi', async importOriginal => ({
  ...(await importOriginal<typeof import('wagmi')>()),
  useAccount: () => wallet,
}))
vi.mock('app/[locale]/hemi-stake/_hooks/useStakeStats', () => ({
  useStakeStats: (select: (stats: object) => unknown) => ({
    data: select({
      locksCount: 1,
      totalStaked: '2060000000000000000000000000',
      walletsStaking: 13353,
    }),
    fetchStatus: 'idle',
    isPending: false,
    status: 'success',
  }),
}))
vi.mock('app/[locale]/hemi-stake/_hooks/useStakingPositions', () => ({
  useStakingPositions() {
    stake.chainIds.push(useHemi().id)
    return {
      data: [
        {
          amount: BigInt('2580000000000000000000000'),
          owner: wallet.address,
          status: 'active',
          tokenId: BigInt(1),
        },
      ],
      fetchStatus: 'idle',
      isLoadingError: false,
      status: 'success',
    }
  },
}))
vi.mock('app/[locale]/hemi-stake/_hooks/useWalletClaimable', () => ({
  useWalletClaimable: () => ({
    claimable: [],
    isError: false,
    isLoading: false,
    prices: { USDC: '1' },
    withBalance: [
      { balance: BigInt(887_150_000), decimals: 6, symbol: 'USDC' },
    ],
  }),
}))
vi.mock('app/[locale]/hemi-stake/_hooks/usePositionsWithRewards', () => ({
  usePositionsWithRewards: () => ({
    positionsWithRewards: stake.positionsWithRewards,
    tokenIds: [BigInt(1)],
  }),
}))
vi.mock('app/[locale]/hemi-stake/_hooks/useCollectAllRewards', () => ({
  useCollectRewards: () => ({ mutate: stake.collect }),
  useIsCollectingRewards: () => false,
}))
vi.mock('app/[locale]/hemi-stake/_hooks/useRewardsPaused', () => ({
  useRewardsPaused: () => ({ isBlocked: false, isPaused: false }),
}))
vi.mock('app/[locale]/hemi-stake/_hooks/useDrawerStakingQueryString', () => ({
  useDrawerStakingQueryString: () => ({ setDrawerQueryString: vi.fn() }),
}))
vi.mock('app/[locale]/hemi-stake/_components/stakeDrawers', () => ({
  ClaimDrawers: () => null,
}))
vi.mock('components/pixelPool', () => ({ PixelPool: () => null }))

const renderPage = () =>
  render(
    <IntlProvider locale="en" messages={en}>
      <MemoryRouter initialEntries={['/en']}>
        <CollectRewardsOperationProvider>
          <HomePage />
        </CollectRewardsOperationProvider>
      </MemoryRouter>
    </IntlProvider>,
  )

const statCardText = function (
  screen: Awaited<ReturnType<typeof renderPage>>,
  label: string,
) {
  const card = screen.getByText(label).element().closest('[aria-busy]')
  return card?.textContent
}

describe('HomePage', function () {
  beforeEach(function () {
    network.type = 'mainnet'
    queries.prices = loaded({ HEMI: '0.5' })
    wallet.status = 'connected'
    stake.chainIds = []
    stake.positionsWithRewards = [{ tokenId: BigInt(1) }]
  })

  it('should show Hemi in numbers', async function () {
    const screen = await renderPage()
    await expect.element(screen.getByText(/^\$0\.50*$/)).toBeVisible()
    await expect.element(screen.getByText('2.06B HEMI')).toBeVisible()
    await expect.element(screen.getByText('13,353')).toBeVisible()
  })

  it('should link to Stake, Tunnel and Explore', async function () {
    const screen = await renderPage()
    await expect
      .element(screen.getByRole('link', { name: /^Stake/ }))
      .toHaveAttribute('href', '/en/hemi-stake')
    await expect
      .element(screen.getByRole('link', { name: /Tunnel/ }))
      .toHaveAttribute('href', '/en/tunnel')
    await expect
      .element(screen.getByRole('link', { name: /Explore/ }))
      .toHaveAttribute('href', '/en/explore')
  })

  it('should link to the full analytics', async function () {
    const screen = await renderPage()
    await expect
      .element(screen.getByRole('link', { name: 'See our full analytics' }))
      .toHaveAttribute('href', '/en/hemi-stake/analytics')
  })

  it('should open the full analytics on mainnet from testnet', async function () {
    network.type = 'testnet'
    const screen = await renderPage()
    await expect
      .element(screen.getByRole('link', { name: 'See our full analytics' }))
      .toHaveAttribute('href', '/en/hemi-stake/analytics?networkType=mainnet')
  })

  it('should show the mainnet numbers on testnet', async function () {
    network.type = 'testnet'
    const screen = await renderPage()
    await expect.element(screen.getByText(/^\$0\.50*$/)).toBeVisible()
    await expect.element(screen.getByText('2.06B HEMI')).toBeVisible()
    await expect.element(screen.getByText('13,353')).toBeVisible()
  })

  it('should show a dash when the prices lack HEMI', async function () {
    queries.prices = loaded({ ETH: '3000' })
    const screen = await renderPage()
    await expect
      .poll(() => statCardText(screen, 'HEMI price'))
      .toBe('HEMI price-')
  })

  it('should show a dash when the portal API is not configured', async function () {
    queries.prices = disabled
    const screen = await renderPage()
    await expect
      .poll(() => statCardText(screen, 'HEMI price'))
      .toBe('HEMI price-')
  })

  describe('your stake', function () {
    it('should ask to connect a wallet when none is connected', async function () {
      wallet.status = 'disconnected'
      const screen = await renderPage()
      await expect
        .element(
          screen.getByText('Connect a wallet to see your stake and rewards.'),
        )
        .toBeVisible()
      await expect
        .element(screen.getByRole('button', { name: 'Connect Wallet' }))
        .toBeVisible()
      await expect
        .element(screen.getByText('Available to claim'))
        .not.toBeInTheDocument()
    })

    it('should show the stake and what is available to claim', async function () {
      const screen = await renderPage()
      await expect.element(screen.getByText('2.58M HEMI')).toBeVisible()
      await expect
        .poll(() => statCardText(screen, 'Available to claim'))
        .toBe('Available to claim$887.15')
      await expect
        .element(screen.getByRole('link', { name: 'Open Stake' }))
        .toHaveAttribute('href', '/en/hemi-stake')
    })

    it('should open Stake on mainnet from testnet', async function () {
      network.type = 'testnet'
      const screen = await renderPage()
      await expect
        .element(screen.getByRole('link', { name: 'Open Stake' }))
        .toHaveAttribute('href', '/en/hemi-stake?networkType=mainnet')
    })

    it('should read the mainnet stake on testnet', async function () {
      network.type = 'testnet'
      await renderPage()
      await expect.poll(() => stake.chainIds.length).toBeGreaterThan(0)
      expect(new Set(stake.chainIds)).toEqual(new Set([hemiMainnet.id]))
    })

    it('should claim the rewards', async function () {
      const screen = await renderPage()
      await screen.getByRole('button', { name: 'Claim all rewards' }).click()
      expect(stake.collect).toHaveBeenCalledOnce()
    })

    it('should hide the claim button without rewards', async function () {
      stake.positionsWithRewards = []
      const screen = await renderPage()
      await expect
        .element(screen.getByRole('link', { name: 'Open Stake' }))
        .toBeVisible()
      await expect
        .element(screen.getByRole('button', { name: 'Claim all rewards' }))
        .not.toBeInTheDocument()
    })
  })
})
