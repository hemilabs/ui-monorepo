import { ExplorePage } from 'app/[locale]/explore/page'
import en from 'messages/en.json'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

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
  it('should list the swap apps and the demos on mainnet', async function () {
    const screen = await renderPage('mainnet')

    await expect
      .element(screen.getByText('DEXs and demos on Hemi.'))
      .toBeVisible()
    await expect
      .element(screen.getByRole('link', { name: /Jumper/ }))
      .toHaveAttribute(
        'href',
        'https://jumper.xyz/?fromChain=43111&toChain=43111',
      )
    await expect
      .element(screen.getByRole('link', { name: /Oku/ }))
      .toHaveAttribute('href', 'https://oku.trade?inputChain=hemi')
    expect(screen.getByRole('listitem').elements().length).toBe(10)
    await expect.element(screen.getByText('Pure Finance')).toBeVisible()
  })

  it('should show only the demos on testnet', async function () {
    const screen = await renderPage('testnet')

    await expect.element(screen.getByText('Demos on Hemi.')).toBeVisible()
    await expect.element(screen.getByText('Pure Finance')).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Swap' }).query()).toBeNull()
    expect(screen.getByRole('link', { name: /Jumper/ }).query()).toBeNull()
  })
})
