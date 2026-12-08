import { VetroFeeRow } from 'app/[locale]/hemi-earn/vault/[shareAddress]/_components/vetroFeeRow'
import en from 'messages/en.json'
import { type ReactNode } from 'react'
import { IntlProvider } from 'use-intl'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'

const feeScheduleUrl = 'https://docs.vetro.org/mechanics/fees#hemi-earn'

const withIntl = (children: ReactNode) => (
  <IntlProvider locale="en" messages={en}>
    {children}
  </IntlProvider>
)

describe('VetroFeeRow', function () {
  it('opens the Vetro fee schedule as an external link', async function () {
    const screen = await render(
      withIntl(
        <VetroFeeRow
          feeScheduleUrl={feeScheduleUrl}
          isError={false}
          label="Vetro deposit fee"
          percentage={1}
        />,
      ),
    )

    const link = screen.getByRole('link', { name: 'View fees' })

    await expect.element(link).toHaveAttribute('href', feeScheduleUrl)
    await expect.element(link).toHaveAttribute('target', '_blank')
    await expect.element(link).toHaveAttribute('rel', 'noopener noreferrer')
  })
})
