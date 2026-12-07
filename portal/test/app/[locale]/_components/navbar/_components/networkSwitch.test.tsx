import { NetworkSwitch } from 'app/[locale]/_components/navbar/_components/networkSwitch'
import en from 'messages/en.json'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

vi.mock('hooks/useNetworkType', () => ({
  defaultNetworkType: 'mainnet',
  networkTypes: ['mainnet', 'testnet'],
  useNetworkType: () => ['mainnet', vi.fn()],
}))
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({}) }))

const renderSwitch = () =>
  render(
    <IntlProvider locale="en" messages={en}>
      <NetworkSwitch />
    </IntlProvider>,
  )

describe('NetworkSwitch', function () {
  it('should close its dropdown when clicking the row again', async function () {
    const screen = await renderSwitch()

    await screen.getByText('Mainnet').click()
    await expect
      .element(screen.getByRole('button', { name: 'testnet' }))
      .toBeVisible()

    await screen.getByText('Mainnet').click()

    await expect
      .element(screen.getByRole('button', { name: 'testnet' }))
      .not.toBeInTheDocument()
  })

  it('should open when clicking the edge of its row', async function () {
    const screen = await renderSwitch()

    const container = screen
      .getByText('Mainnet')
      .element()
      .closest<HTMLElement>('[class~="group/item"]')!
    container.click()

    await expect
      .element(screen.getByRole('button', { name: 'testnet' }))
      .toBeVisible()
  })

  it('should close its dropdown when the page scrolls', async function () {
    const screen = await renderSwitch()

    await screen.getByText('Mainnet').click()
    await expect
      .element(screen.getByRole('button', { name: 'testnet' }))
      .toBeVisible()

    window.dispatchEvent(new Event('scroll'))

    await expect
      .element(screen.getByRole('button', { name: 'testnet' }))
      .not.toBeInTheDocument()
  })
})
