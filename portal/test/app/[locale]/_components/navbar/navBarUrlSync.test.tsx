import { NavBarUrlSync } from 'app/[locale]/_components/navbar/navBarUrlSync'
import { MemoryRouter, useNavigate } from 'react-router'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

vi.mock('hooks/useNetworkType', () => ({
  useNetworkType: () => ['mainnet'],
}))

const ToSection = function () {
  const navigate = useNavigate()
  return (
    <button onClick={() => navigate('/en/get-started#tutorials')} type="button">
      To section
    </button>
  )
}

describe('NavBarUrlSync', function () {
  it('should close the navbar when only the hash changes', async function () {
    const closeNavbar = vi.fn()
    const screen = await render(
      <IntlProvider locale="en" messages={{}}>
        <MemoryRouter initialEntries={['/en/get-started']}>
          <NavBarUrlSync closeNavbar={closeNavbar} />
          <ToSection />
        </MemoryRouter>
      </IntlProvider>,
    )
    await expect.poll(() => closeNavbar.mock.calls.length).toBeGreaterThan(0)
    closeNavbar.mockClear()

    await screen.getByRole('button', { name: 'To section' }).click()

    await expect.poll(() => closeNavbar.mock.calls.length).toBe(1)
  })
})
