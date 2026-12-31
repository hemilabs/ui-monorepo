import { ExplorePage } from 'app/[locale]/explore/page'
import en from 'messages/en.json'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const stargateEth = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE'
const zeroAddress = '0x0000000000000000000000000000000000000000'

const network = vi.hoisted(() => ({ type: 'mainnet' }))

vi.mock('hooks/useNetworkType', () => ({
  useNetworkType: () => [network.type],
}))
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({}) }))

const renderPage = function (networkType: string) {
  network.type = networkType
  return render(
    <IntlProvider locale="en" messages={en}>
      <ExplorePage />
    </IntlProvider>,
  )
}

describe('ExplorePage', function () {
  it('should list the swap apps, the partner bridges and the demos on mainnet', async function () {
    const screen = await renderPage('mainnet')

    expect(
      Array.from(screen.container.querySelectorAll('img')).every(
        image => image.getAttribute('alt') === '',
      ),
    ).toBe(true)
    await expect
      .element(screen.getByText('DEXs, partner bridges and demos on Hemi.'))
      .toBeVisible()
    await expect
      .element(screen.getByRole('link', { name: /Jumper\s*Aggregator/ }))
      .toHaveAttribute(
        'href',
        'https://jumper.xyz/?fromChain=43111&toChain=43111',
      )
    await expect
      .element(screen.getByRole('link', { name: /Oku/ }))
      .toHaveAttribute('href', 'https://oku.trade?inputChain=hemi')
    await expect
      .element(screen.getByRole('link', { name: /Stargate\s*Partner bridge/ }))
      .toHaveAttribute(
        'href',
        `https://stargate.finance/bridge?dstChain=hemi&dstToken=${stargateEth}&srcChain=ethereum&srcToken=${stargateEth}`,
      )
    await expect
      .element(screen.getByRole('link', { name: /Jumper\s*Partner bridge/ }))
      .toHaveAttribute(
        'href',
        `https://jumper.xyz/?fromChain=1&fromToken=${zeroAddress}&toChain=43111&toToken=${zeroAddress}`,
      )
    await expect
      .element(screen.getByRole('link', { name: /Interport\s*Partner bridge/ }))
      .toHaveAttribute('href', 'https://app.interport.fi/bridge/1/43111')
    await expect
      .element(screen.getByText('Use partner bridges at your own risk'))
      .toBeVisible()
    expect(screen.getByRole('listitem').elements().length).toBe(13)
    await expect.element(screen.getByText('Pure Finance')).toBeVisible()
  })

  it('should show only the demos on testnet', async function () {
    const screen = await renderPage('testnet')

    await expect.element(screen.getByText('Demos on Hemi.')).toBeVisible()
    await expect.element(screen.getByText('Pure Finance')).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Swap' }).query()).toBeNull()
    expect(screen.getByRole('heading', { name: 'Bridges' }).query()).toBeNull()
    expect(screen.getByRole('link', { name: /Jumper/ }).query()).toBeNull()
    expect(
      screen.getByText('Use partner bridges at your own risk').query(),
    ).toBeNull()
  })
})
