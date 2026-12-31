import { NavbarDrawer } from 'app/[locale]/_components/navbar/navbarDrawer'
import { Drawer } from 'components/drawer'
import en from 'messages/en.json'
import { MemoryRouter } from 'react-router'
import { IntlProvider } from 'use-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const network = vi.hoisted(() => ({
  listeners: new Set<() => void>(),
  type: 'mainnet',
}))
const umami = vi.hoisted(() => ({ track: vi.fn() }))

vi.mock('btc-wallet/hooks/useAccount', () => ({
  useAccount: () => ({ address: undefined, status: 'disconnected' }),
}))
vi.mock('components/actionableOperations', () => ({
  ActionableOperations: () => null,
}))
vi.mock('hooks/useDrawerContext', () => ({
  useDrawerContext: () => ({ openDrawer: vi.fn() }),
}))
vi.mock('hooks/useHemi', () => ({
  useHemi: () => ({
    blockExplorers: { default: { url: 'https://explorer.hemi.xyz' } },
  }),
}))
vi.mock('hooks/useNetworkType', async function () {
  const { useSyncExternalStore } = await import('react')
  const subscribe = function (listener: () => void) {
    network.listeners.add(listener)
    return () => network.listeners.delete(listener)
  }
  const setNetworkType = function (type: string) {
    network.type = type
    network.listeners.forEach(listener => listener())
  }
  return {
    defaultNetworkType: 'mainnet',
    networkTypes: ['mainnet', 'testnet'],
    useNetworkType: () => [
      useSyncExternalStore(subscribe, () => network.type),
      setNetworkType,
    ],
  }
})
vi.mock('hooks/useTunnelOperationByConnectedWallet', () => ({
  useTunnelOperationByConnectedWallet: () => ({ pathname: '/tunnel' }),
}))
vi.mock('hooks/useTvl', () => ({
  useTvl: () => ({ data: 800_000_000, isError: false }),
}))
vi.mock('hooks/useUmami', () => ({ useUmami: () => umami }))
vi.mock('wagmi', () => ({
  useAccount: () => ({ address: undefined, status: 'disconnected' }),
}))

const endTransition = () =>
  document.querySelector('.drawer-panel')?.dispatchEvent(
    new TransitionEvent('transitionend', {
      bubbles: true,
      propertyName: 'transform',
    }),
  )

const renderMenu = (onClose?: VoidFunction) =>
  render(
    <IntlProvider locale="en" messages={en}>
      <MemoryRouter initialEntries={['/en/tunnel']}>
        <Drawer onClose={onClose}>
          <NavbarDrawer />
        </Drawer>
      </MemoryRouter>
    </IntlProvider>,
  )

describe('NavbarDrawer', function () {
  beforeEach(function () {
    network.type = 'mainnet'
  })

  it('should list the pages, More and Account', async function () {
    const screen = await renderMenu()
    await Promise.all(
      ['Home', 'Stake', 'Tunnel', 'Explore'].map(name =>
        expect
          .element(screen.getByRole('link', { exact: true, name }))
          .toBeVisible(),
      ),
    )
    await expect
      .element(screen.getByRole('button', { name: 'More' }))
      .toBeVisible()
    await expect
      .element(screen.getByRole('button', { name: 'Account' }))
      .toBeVisible()
  })

  it('should open More and go back to the pages', async function () {
    const screen = await renderMenu()
    await screen.getByRole('button', { name: 'More' }).click()
    await expect
      .element(screen.getByRole('link', { name: 'Tutorials' }))
      .toBeVisible()
    await expect
      .element(screen.getByRole('link', { name: /Hemi Bitcoin Kit/ }))
      .toBeVisible()

    await screen.getByRole('button', { name: 'Back' }).click()
    await expect
      .element(screen.getByRole('link', { exact: true, name: 'Home' }))
      .toBeVisible()
  })

  it('should switch to testnet from More', async function () {
    const screen = await renderMenu()
    await screen.getByRole('button', { name: 'More' }).click()
    await screen.getByRole('button', { name: /^Network/ }).click()
    await screen.getByRole('button', { name: 'testnet' }).click()
    expect(network.type).toBe('testnet')
  })

  it('should keep the current network without switching again', async function () {
    const screen = await renderMenu()
    await screen.getByRole('button', { name: 'More' }).click()
    await screen.getByRole('button', { name: /^Network/ }).click()
    const mainnet = screen.getByRole('button', { name: 'mainnet' })
    await expect.element(mainnet).toBeEnabled()
    await expect.element(mainnet).toHaveAttribute('aria-pressed', 'true')

    await mainnet.click()
    expect(umami.track).not.toHaveBeenCalled()
  })

  it('should go back from Network to More', async function () {
    const screen = await renderMenu()
    await screen.getByRole('button', { name: 'More' }).click()
    await screen.getByRole('button', { name: /^Network/ }).click()
    await expect
      .element(screen.getByRole('button', { name: 'mainnet' }))
      .toBeVisible()

    await screen.getByRole('button', { name: 'Back' }).click()
    await expect
      .element(screen.getByRole('link', { name: 'Tutorials' }))
      .toBeVisible()
  })

  it('should list the languages and go back to Account', async function () {
    const screen = await renderMenu()
    await screen.getByRole('button', { name: 'Account' }).click()
    await screen.getByRole('button', { name: /^Language/ }).click()
    await Promise.all(
      [/english/i, /español/i, /português/i].map(name =>
        expect.element(screen.getByRole('button', { name })).toBeVisible(),
      ),
    )
    await expect
      .element(screen.getByRole('button', { name: /english/i }))
      .toHaveAttribute('aria-pressed', 'true')

    await screen.getByRole('button', { name: 'Back' }).click()
    await expect
      .element(screen.getByRole('button', { name: /EVM Wallet/ }))
      .toBeVisible()
  })

  it('should not move the focus when the menu opens', async function () {
    const screen = await renderMenu()
    await expect
      .element(screen.getByRole('button', { name: 'More' }))
      .toBeVisible()
    expect(document.activeElement).toBe(document.body)
  })

  it.each([
    { parent: undefined, title: 'More' },
    { parent: 'More', title: 'Network' },
    { parent: undefined, title: 'Account' },
    { parent: 'Account', title: 'Language' },
    { parent: 'Account', title: 'Legal and Privacy' },
  ])(
    'should move the focus to the $title title and give it back to its row',
    async function ({ parent, title }) {
      const screen = await renderMenu()
      if (parent) {
        await screen.getByRole('button', { name: parent }).click()
      }
      const row = screen.getByRole('button', { name: new RegExp(`^${title}`) })
      await expect.element(row).toBeVisible()
      row.element().focus()
      await userEvent.keyboard('{Enter}')
      await expect
        .element(screen.getByRole('heading', { exact: true, name: title }))
        .toHaveFocus()

      await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
      await expect
        .element(screen.getByRole('button', { name: 'Back' }))
        .toHaveFocus()

      await userEvent.keyboard('{Enter}')
      await expect.element(row).toHaveFocus()
    },
  )

  it('should track opening Language and Legal and Privacy', async function () {
    const screen = await renderMenu()
    await screen.getByRole('button', { name: 'Account' }).click()
    await screen.getByRole('button', { name: /^Language/ }).click()
    expect(umami.track).toHaveBeenCalledWith('nav - language')

    await screen.getByRole('button', { name: 'Back' }).click()
    await screen.getByRole('button', { name: 'Legal and Privacy' }).click()
    expect(umami.track).toHaveBeenCalledWith('nav - legal and privacy')
  })

  it('should show the legal links', async function () {
    const screen = await renderMenu()
    await screen.getByRole('button', { name: 'Account' }).click()
    await screen.getByRole('button', { name: 'Legal and Privacy' }).click()
    await expect
      .element(screen.getByRole('link', { name: 'Terms of Use' }))
      .toHaveAttribute('href', expect.stringMatching(/\/terms$/))
    await expect
      .element(screen.getByRole('link', { name: 'Privacy Policy' }))
      .toHaveAttribute('href', expect.stringMatching(/\/privacy-policy\/$/))
    await expect
      .element(
        screen.getByRole('link', {
          name: 'Data provided by CoinMarketCap.com',
        }),
      )
      .toHaveAttribute('href', 'https://coinmarketcap.com/')
  })

  it('should show the testnet badge by the logo', async function () {
    network.type = 'testnet'
    const screen = await renderMenu()
    await expect
      .element(screen.getByText('testnet', { exact: true }))
      .toBeVisible()
  })

  it('should close the menu from the pages', async function () {
    const onClose = vi.fn()
    const screen = await renderMenu(onClose)
    await screen.getByRole('button', { name: 'Close' }).click()
    endTransition()
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('should close the menu from a sub-screen', async function () {
    const onClose = vi.fn()
    const screen = await renderMenu(onClose)
    await screen.getByRole('button', { name: 'More' }).click()
    await screen.getByRole('button', { name: 'Close' }).click()
    endTransition()
    expect(onClose).toHaveBeenCalledOnce()
  })
})
