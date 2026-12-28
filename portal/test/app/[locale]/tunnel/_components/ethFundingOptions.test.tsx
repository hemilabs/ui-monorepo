import { type FetchStatus } from '@tanstack/react-query'
import { EthFundingOptions } from 'app/[locale]/tunnel/_components/ethFundingOptions'
import en from 'messages/en.json'
import { IntlProvider } from 'use-intl'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const renderOptions = ({
  balanceFetchStatus = 'idle' as FetchStatus,
  balanceLoaded = true,
  chainId = 1,
  insufficient = true,
  isMainnet = true,
  isNative = true,
  isPlaceholderData = false,
} = {}) =>
  render(
    <IntlProvider locale="en" messages={en}>
      <EthFundingOptions
        balanceFetchStatus={balanceFetchStatus}
        balanceLoaded={balanceLoaded}
        chainId={chainId}
        errorKey={insufficient ? 'insufficient-balance' : undefined}
        isMainnet={isMainnet}
        isNative={isNative}
        isPlaceholderData={isPlaceholderData}
      />
    </IntlProvider>,
  )

describe('ETH funding options', function () {
  afterEach(() => vi.unstubAllEnvs())

  it('requires explicit opt-in', async function () {
    vi.stubEnv('VITE_BITPONT_FUNDING', undefined)
    const screen = await renderOptions()
    expect(screen.container.querySelector('details')).toBeNull()
  })

  it('waits for the native balance', async function () {
    vi.stubEnv('VITE_BITPONT_FUNDING', 'true')
    const screen = await renderOptions({ balanceLoaded: false })
    expect(screen.container.querySelector('details')).toBeNull()
  })

  it.each([
    { balanceFetchStatus: 'fetching' as const },
    { balanceFetchStatus: 'paused' as const },
    { isPlaceholderData: true },
  ])('ignores a cached shortfall during %j', async function (overrides) {
    vi.stubEnv('VITE_BITPONT_FUNDING', 'true')
    const screen = await renderOptions(overrides)
    expect(screen.container.querySelector('details')).toBeNull()
  })

  it('hides the panel when the balance covers the amount', async function () {
    vi.stubEnv('VITE_BITPONT_FUNDING', 'true')
    const screen = await renderOptions({ insufficient: false })
    expect(screen.container.querySelector('details')).toBeNull()
  })

  it.each([{ chainId: 43111 }, { isMainnet: false }, { isNative: false }])(
    'excludes other networks or tokens %j',
    async function (overrides) {
      vi.stubEnv('VITE_BITPONT_FUNDING', 'true')
      const screen = await renderOptions(overrides)
      expect(screen.container.querySelector('details')).toBeNull()
    },
  )

  it('offers only fixed Ethereum funding links after a fee notice', async function () {
    vi.stubEnv('VITE_BITPONT_FUNDING', 'true')
    const screen = await renderOptions()
    const { container } = screen
    expect(container.querySelector('details')?.open).toBe(false)
    await screen.getByText('Need ETH on Ethereum?').click()
    expect(container.querySelector('details')?.open).toBe(true)
    expect(container.querySelector('p')?.textContent).toContain(
      'may earn a fee',
    )
    const links = Array.from(container.querySelectorAll('a'))
    expect(links.map(link => link.href)).toEqual([
      'https://www.bitpont.com/bridge/polygon/usdc/ethereum/eth/#bridgeTicket',
      'https://www.bitpont.com/bridge/arbitrum/usdc/ethereum/eth/#bridgeTicket',
    ])
    links.forEach(function (link) {
      expect(link.target).toBe('_blank')
      expect(link.rel).toBe('noopener noreferrer')
    })
  })
})
