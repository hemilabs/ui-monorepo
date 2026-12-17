import { AccountPanel } from 'app/[locale]/_components/navbar/_components/account/accountPanel'
import en from 'messages/en.json'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { type Locator, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const mocks = vi.hoisted(() => ({
  openDrawer: vi.fn(),
  push: vi.fn(),
  track: vi.fn(),
}))

vi.mock('btc-wallet/hooks/useAccount', () => ({
  useAccount: () => ({ address: undefined, status: 'disconnected' }),
}))
vi.mock('hooks/useDrawerContext', () => ({
  useDrawerContext: () => ({ openDrawer: mocks.openDrawer }),
}))
vi.mock('hooks/useUmami', () => ({
  useUmami: () => ({ track: mocks.track }),
}))
vi.mock('i18n/navigation', () => ({
  usePathname: () => '/tunnel',
  useRouter: () => ({ push: mocks.push }),
}))
vi.mock('nuqs/adapters/react-router/v8', () => ({
  useOptimisticSearchParams: () => new URLSearchParams(),
}))
vi.mock('wagmi', () => ({
  useAccount: () => ({
    address: '0xA6b1C2d3E4f5A6b1C2d3E4f5A6b1C2d3E4f574A4',
    status: 'connected',
  }),
}))

// Without Tailwind the panel is not fixed, so a locator click would scroll the
// page to reach it, and scrolling closes the panel.
const clickInPanel = (locator: Locator) =>
  (locator.element() as HTMLElement).click()

const renderPanel = () =>
  render(
    <IntlProvider locale="en" messages={en}>
      <AccountPanel />
    </IntlProvider>,
  )

describe('AccountPanel', function () {
  it('should show the EVM address and a Connect action for BTC', async function () {
    const screen = await renderPanel()

    await screen.getByText('Account').click()

    await expect
      .element(
        screen
          .getByRole('button', { name: /EVM Wallet/ })
          .getByText('0xA6b1...74A4'),
      )
      .toBeVisible()
    await expect
      .element(
        screen
          .getByRole('button', { name: /BTC Wallet/ })
          .getByText('Connect', { exact: true }),
      )
      .toBeVisible()
  })

  it('should open and track the Connect Wallets drawer and close when a wallet is clicked', async function () {
    const screen = await renderPanel()

    await screen.getByText('Account').click()
    clickInPanel(screen.getByRole('button', { name: /BTC Wallet/ }))

    expect(mocks.openDrawer).toHaveBeenCalledExactlyOnceWith('btc')
    expect(mocks.track).toHaveBeenCalledExactlyOnceWith('connect wallets')
    await expect.element(screen.getByText('BTC Wallet')).not.toBeInTheDocument()
  })

  it('should open the Connect Wallets drawer on EVM from the EVM row', async function () {
    const screen = await renderPanel()

    await screen.getByText('Account').click()
    clickInPanel(screen.getByRole('button', { name: /EVM Wallet/ }))

    expect(mocks.openDrawer).toHaveBeenCalledExactlyOnceWith('evm')
  })

  it('should reopen without the submenu left open before a wallet was clicked', async function () {
    const screen = await renderPanel()

    await screen.getByText('Account').click()
    clickInPanel(screen.getByRole('button', { name: /Language/ }))
    await expect
      .element(screen.getByRole('button', { name: 'español' }))
      .toBeVisible()
    clickInPanel(screen.getByRole('button', { name: /BTC Wallet/ }))
    await expect.element(screen.getByText('BTC Wallet')).not.toBeInTheDocument()

    await screen.getByText('Account').click()

    await expect.element(screen.getByText('BTC Wallet')).toBeVisible()
    await expect
      .element(screen.getByRole('button', { name: 'español' }))
      .not.toBeInTheDocument()
  })

  it('should change the locale from the Language submenu', async function () {
    const screen = await renderPanel()

    await screen.getByText('Account').click()
    clickInPanel(screen.getByRole('button', { name: /Language/ }))
    await expect
      .element(screen.getByRole('button', { name: 'español' }))
      .toBeVisible()
    clickInPanel(screen.getByRole('button', { name: 'español' }))

    expect(mocks.push).toHaveBeenCalledExactlyOnceWith('/tunnel', {
      locale: 'es',
    })
  })

  it('should close the Language submenu when Legal and Privacy opens', async function () {
    const screen = await renderPanel()

    await screen.getByText('Account').click()
    clickInPanel(screen.getByRole('button', { name: /Language/ }))
    await expect
      .element(screen.getByRole('button', { name: 'español' }))
      .toBeVisible()
    clickInPanel(screen.getByRole('button', { name: /Legal and Privacy/ }))

    await expect
      .element(screen.getByRole('link', { name: 'Terms of Use' }))
      .toBeVisible()
    await expect
      .element(screen.getByRole('button', { name: 'español' }))
      .not.toBeInTheDocument()
  })

  it('should track opening a submenu, not closing it', async function () {
    const screen = await renderPanel()

    await screen.getByText('Account').click()
    clickInPanel(screen.getByRole('button', { name: /Language/ }))
    await expect
      .element(screen.getByRole('button', { name: 'español' }))
      .toBeVisible()
    clickInPanel(screen.getByRole('button', { name: /Language/ }))
    await expect
      .element(screen.getByRole('button', { name: 'español' }))
      .not.toBeInTheDocument()

    expect(mocks.track).toHaveBeenCalledExactlyOnceWith('nav - language')
  })

  it('should show the terms and privacy links in the Legal submenu', async function () {
    const screen = await renderPanel()

    await screen.getByText('Account').click()
    clickInPanel(screen.getByRole('button', { name: /Legal and Privacy/ }))

    await expect
      .element(screen.getByRole('link', { name: 'Terms of Use' }))
      .toBeVisible()
    await expect
      .element(screen.getByRole('link', { name: 'Privacy Policy' }))
      .toBeVisible()
  })

  it('should keep the Account panel open on a press inside the submenu', async function () {
    const screen = await renderPanel()

    await screen.getByText('Account').click()
    clickInPanel(screen.getByRole('button', { name: /Language/ }))
    await expect
      .element(screen.getByRole('button', { name: 'español' }))
      .toBeVisible()
    screen
      .getByRole('button', { name: 'español' })
      .element()
      .dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await new Promise(requestAnimationFrame)

    await expect.element(screen.getByText('EVM Wallet')).toBeVisible()
  })

  it('should close only the submenu on Escape and focus its row', async function () {
    const screen = await renderPanel()

    screen.getByRole('button', { name: 'Account' }).element().focus()
    await userEvent.keyboard('{Enter}')
    screen
      .getByRole('button', { name: /Language/ })
      .element()
      .focus()
    await userEvent.keyboard('{Enter}')
    await expect
      .element(screen.getByRole('button', { name: 'English' }))
      .toHaveFocus()

    await userEvent.keyboard('{Escape}')

    await expect
      .element(screen.getByRole('button', { name: 'español' }))
      .not.toBeInTheDocument()
    await expect.element(screen.getByText('EVM Wallet')).toBeVisible()
    await expect
      .element(screen.getByRole('button', { name: /Language/ }))
      .toHaveFocus()
  })
})
