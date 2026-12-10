import { HomePage } from 'app/[locale]/page'
import en from 'messages/en.json'
import { MemoryRouter } from 'react-router'
import { IntlProvider } from 'use-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const network = vi.hoisted(() => ({ type: 'mainnet' }))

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
  tvl: undefined as unknown,
}))

vi.mock('hooks/useNetworkType', () => ({
  defaultNetworkType: 'mainnet',
  useNetworkType: () => [network.type, vi.fn()],
}))
vi.mock('hooks/useTvl', () => ({ useTvl: () => queries.tvl }))
vi.mock('hooks/useTokenPrices', () => ({
  useTokenPrices: () => queries.prices,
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

const renderPage = () =>
  render(
    <IntlProvider locale="en" messages={en}>
      <MemoryRouter initialEntries={['/en']}>
        <HomePage />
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
    queries.tvl = loaded(800_000_000)
  })

  it('should show Hemi in numbers', async function () {
    const screen = await renderPage()
    await expect.element(screen.getByText('$800M')).toBeVisible()
    await expect.element(screen.getByText(/^\$0\.50*$/)).toBeVisible()
    await expect.element(screen.getByText('2.06B HEMI')).toBeVisible()
    await expect.element(screen.getByText('13,353')).toBeVisible()
  })

  it('should link to Earn, Tunnel and Explore', async function () {
    const screen = await renderPage()
    await expect
      .element(screen.getByRole('link', { name: /Earn/ }))
      .toHaveAttribute('href', '/en/hemi-stake')
    await expect
      .element(screen.getByRole('link', { name: /Tunnel/ }))
      .toHaveAttribute('href', '/en/tunnel')
    await expect
      .element(screen.getByRole('link', { name: /Explore/ }))
      .toHaveAttribute('href', '/en/explore')
  })

  it('should show the mainnet numbers on testnet', async function () {
    network.type = 'testnet'
    const screen = await renderPage()
    await expect.element(screen.getByText('$800M')).toBeVisible()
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
    queries.tvl = disabled
    const screen = await renderPage()
    await expect
      .poll(() => statCardText(screen, 'TVL on Hemi'))
      .toBe('TVL on Hemi-')
    await expect
      .poll(() => statCardText(screen, 'HEMI price'))
      .toBe('HEMI price-')
  })
})
