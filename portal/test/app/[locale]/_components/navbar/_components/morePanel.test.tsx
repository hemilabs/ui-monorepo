import { MorePanel } from 'app/[locale]/_components/navbar/_components/morePanel'
import en from 'messages/en.json'
import { MemoryRouter } from 'react-router'
import { IntlProvider } from 'use-intl'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { type Locator, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const network = vi.hoisted(() => ({
  listeners: new Set<() => void>(),
  type: 'mainnet',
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
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({}) }))

// Without Tailwind the panel is not fixed, so a locator click would scroll the
// page to reach it, and scrolling closes the panel.
const clickInPanel = (locator: Locator) =>
  (locator.element() as HTMLElement).click()

const renderPanel = () =>
  render(
    <IntlProvider locale="en" messages={en}>
      <MemoryRouter>
        <button type="button">Outside</button>
        <MorePanel />
      </MemoryRouter>
    </IntlProvider>,
  )

describe('MorePanel', function () {
  beforeEach(function () {
    network.type = 'mainnet'
  })

  it('should list the network and build links when opened', async function () {
    const screen = await renderPanel()

    await screen.getByText('More').click()

    await Promise.all(
      ['Explorer', 'Network status', 'Hemi Bitcoin Kit', 'Documentation'].map(
        name =>
          expect
            .element(screen.getByRole('link', { exact: true, name }))
            .toBeVisible(),
      ),
    )
  })

  it('should link the Help rows to their Get started sections', async function () {
    const screen = await renderPanel()

    await screen.getByText('More').click()

    await expect
      .element(screen.getByRole('link', { name: 'Tutorials' }))
      .toHaveAttribute('href', '/en/get-started#tutorials')
    await expect
      .element(screen.getByRole('link', { name: 'Token addresses' }))
      .toHaveAttribute('href', '/en/get-started#token-addresses')
  })

  it('should close when a Help row is followed', async function () {
    const screen = await renderPanel()

    await screen.getByText('More').click()
    await expect.element(screen.getByText('Documentation')).toBeVisible()

    clickInPanel(screen.getByRole('link', { name: 'Tutorials' }))

    await expect
      .element(screen.getByText('Documentation'))
      .not.toBeInTheDocument()
  })

  it('should stay open when a Help row is clicked outside its link', async function () {
    const screen = await renderPanel()

    await screen.getByText('More').click()
    await expect.element(screen.getByText('Documentation')).toBeVisible()
    ;(
      screen.getByRole('link', { name: 'Tutorials' }).element()
        .parentElement as HTMLElement
    ).click()
    // Lets React commit a close, if any, before checking it stayed open.
    await new Promise(requestAnimationFrame)

    await expect.element(screen.getByText('Documentation')).toBeVisible()
  })

  it('should close when clicking outside', async function () {
    const screen = await renderPanel()

    await screen.getByText('More').click()
    await expect.element(screen.getByText('Documentation')).toBeVisible()

    await screen.getByRole('button', { name: 'Outside' }).click()

    await expect
      .element(screen.getByText('Documentation'))
      .not.toBeInTheDocument()
  })

  it('should close when clicking More again', async function () {
    const screen = await renderPanel()

    await screen.getByText('More').click()
    await expect.element(screen.getByText('Documentation')).toBeVisible()

    await screen.getByText('More').click()

    await expect
      .element(screen.getByText('Documentation'))
      .not.toBeInTheDocument()
  })

  it('should close after switching the network', async function () {
    const screen = await renderPanel()

    await screen.getByText('More').click()
    clickInPanel(screen.getByText('Mainnet'))
    await expect
      .element(screen.getByRole('button', { name: 'testnet' }))
      .toBeInTheDocument()
    clickInPanel(screen.getByRole('button', { name: 'testnet' }))

    await expect
      .element(screen.getByText('Documentation'))
      .not.toBeInTheDocument()
    await expect.element(screen.getByText('More')).toBeVisible()
  })

  it('should close the network dropdown when clicking its row again', async function () {
    const screen = await renderPanel()

    await screen.getByText('More').click()
    clickInPanel(screen.getByText('Mainnet'))
    await expect
      .element(screen.getByRole('button', { name: 'testnet' }))
      .toBeVisible()

    clickInPanel(screen.getByText('Mainnet'))

    await expect
      .element(screen.getByRole('button', { name: 'testnet' }))
      .not.toBeInTheDocument()
  })

  it('should open from the keyboard and focus the first link', async function () {
    const screen = await renderPanel()

    screen.getByRole('button', { name: 'More' }).element().focus()
    await userEvent.keyboard('{Enter}')

    await expect
      .element(screen.getByRole('link', { name: 'Tutorials' }))
      .toHaveFocus()
  })

  it('should close with Escape and give focus back to More', async function () {
    const screen = await renderPanel()

    screen.getByRole('button', { name: 'More' }).element().focus()
    await userEvent.keyboard('{Enter}')
    await expect
      .element(screen.getByRole('link', { name: 'Tutorials' }))
      .toHaveFocus()

    await userEvent.keyboard('{Escape}')

    await expect
      .element(screen.getByText('Documentation'))
      .not.toBeInTheDocument()
    await expect
      .element(screen.getByRole('button', { name: 'More' }))
      .toHaveFocus()
  })

  it('should close when tabbing back out of the first link', async function () {
    const screen = await renderPanel()

    screen.getByRole('button', { name: 'More' }).element().focus()
    await userEvent.keyboard('{Enter}')
    await expect
      .element(screen.getByRole('link', { name: 'Tutorials' }))
      .toHaveFocus()

    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')

    await expect
      .element(screen.getByText('Documentation'))
      .not.toBeInTheDocument()
    await expect
      .element(screen.getByRole('button', { name: 'More' }))
      .toHaveFocus()
  })

  it('should close the network dropdown when pressing elsewhere in the panel', async function () {
    const screen = await renderPanel()

    await screen.getByText('More').click()
    clickInPanel(screen.getByText('Mainnet'))
    await expect
      .element(screen.getByRole('button', { name: 'testnet' }))
      .toBeInTheDocument()

    screen
      .getByText('Build')
      .element()
      .dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))

    await expect
      .element(screen.getByRole('button', { name: 'testnet' }))
      .not.toBeInTheDocument()
  })
})
