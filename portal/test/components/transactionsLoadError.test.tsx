import { TransactionsLoadError } from 'components/transactionsLoadError'
import en from 'messages/en.json'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

describe('TransactionsLoadError', function () {
  it('renders the supplied heading and retries when clicked', async function () {
    const onRetry = vi.fn()
    const heading =
      en['tunnel-page']['transaction-history'][
        'could-not-load-all-transactions'
      ]
    const screen = await render(
      <IntlProvider locale="en" messages={en}>
        <TransactionsLoadError heading={heading} onRetry={onRetry} />
      </IntlProvider>,
    )

    await expect.element(screen.getByRole('alert')).toBeVisible()
    await expect
      .element(screen.getByText(heading, { exact: true }))
      .toBeVisible()
    await screen.getByRole('button', { name: en.common['try-again'] }).click()

    expect(onRetry).toHaveBeenCalledOnce()
  })
})
