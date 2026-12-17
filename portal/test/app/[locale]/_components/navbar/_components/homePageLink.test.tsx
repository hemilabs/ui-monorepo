import { HomePageLink } from 'app/[locale]/_components/navbar/_components/homePageLink'
import en from 'messages/en.json'
import { MemoryRouter } from 'react-router'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

vi.mock('hooks/useNetworkType', () => ({
  defaultNetworkType: 'mainnet',
  useNetworkType: () => ['mainnet', vi.fn()],
}))
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({}) }))

const renderAt = (path: string) =>
  render(
    <IntlProvider locale="en" messages={en}>
      <MemoryRouter initialEntries={[path]}>
        <HomePageLink />
      </MemoryRouter>
    </IntlProvider>,
  )

describe('HomePageLink', function () {
  it('should link to the locale index without a trailing slash', async function () {
    const screen = await renderAt('/en/tunnel')
    await expect
      .element(screen.getByRole('link', { name: 'Home' }))
      .toHaveAttribute('href', '/en')
  })

  it('should be the current page at the locale index', async function () {
    const screen = await renderAt('/en')
    await expect
      .element(screen.getByRole('link', { name: 'Home' }))
      .toHaveAttribute('aria-current', 'page')
  })

  it('should not be the current page elsewhere', async function () {
    const screen = await renderAt('/en/tunnel')
    await expect
      .element(screen.getByRole('link', { name: 'Home' }))
      .not.toHaveAttribute('aria-current')
  })
})
