import { DepositBlocked } from 'app/[locale]/hemi-earn/vault/[shareAddress]/_components/depositBlocked'
import en from 'messages/en.json'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

vi.mock('app/[locale]/hemi-earn/_hooks/useIsSanctioned', () => ({
  useIsSanctioned: () => ({ isFetching: false, refetch: vi.fn() }),
}))

describe('DepositBlocked', function () {
  it('renders support view', async function () {
    const screen = await render(
      <IntlProvider locale="en" messages={en}>
        <DepositBlocked reason="restricted-location" />
      </IntlProvider>,
    )

    await expect
      .element(screen.getByText("Hemi Earn isn't available in your location"))
      .toBeInTheDocument()
  })

  it('renders retry screening view', async function () {
    const screen = await render(
      <IntlProvider locale="en" messages={en}>
        <DepositBlocked reason="screening-unavailable" />
      </IntlProvider>,
    )

    await expect
      .element(screen.getByRole('button', { name: 'Try again' }))
      .toBeInTheDocument()
  })

  it('renders message view', async function () {
    const screen = await render(
      <IntlProvider locale="en" messages={en}>
        <DepositBlocked reason="vault-not-found" />
      </IntlProvider>,
    )

    await expect
      .element(screen.getByText('This vault is no longer available.'))
      .toBeInTheDocument()
  })
})
