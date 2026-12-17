import { StakeLink } from 'app/[locale]/_components/navbar/_components/stakeLink'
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
        <StakeLink />
      </MemoryRouter>
    </IntlProvider>,
  )

describe('StakeLink', function () {
  it('should link to Hemi Stake', async function () {
    const screen = await renderAt('/en/tunnel')
    await expect
      .element(screen.getByRole('link', { name: 'Stake' }))
      .toHaveAttribute('href', '/en/hemi-stake')
  })

  it.each(['/en/hemi-stake', '/en/hemi-stake/analytics'])(
    'should be the current page at %s',
    async function (path) {
      const screen = await renderAt(path)
      await expect
        .element(screen.getByRole('link', { name: 'Stake' }))
        .toHaveAttribute('aria-current', 'page')
    },
  )

  it('should not be the current page elsewhere', async function () {
    const screen = await renderAt('/en/tunnel')
    await expect
      .element(screen.getByRole('link', { name: 'Stake' }))
      .not.toHaveAttribute('aria-current')
  })
})
