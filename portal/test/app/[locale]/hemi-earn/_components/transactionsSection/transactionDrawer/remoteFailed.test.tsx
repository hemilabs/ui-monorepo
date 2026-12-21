import { RemoteFailedCta } from 'app/[locale]/hemi-earn/_components/transactionsSection/transactionDrawer/remoteFailed'
import { useCanDepositForTransaction } from 'app/[locale]/hemi-earn/_hooks/useCanDeposit'
import en from 'messages/en.json'
import { type ReactNode } from 'react'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { baseTx } from '../../../_utils/fixtures'

vi.mock('app/[locale]/hemi-earn/_hooks/useCanDeposit', () => ({
  useCanDepositForTransaction: vi.fn(),
}))
vi.mock('app/[locale]/hemi-earn/_hooks/useRemoteFailedActions', () => ({
  useCancelRequest: () => ({ isPending: false, mutate: vi.fn() }),
  useRetryRequest: () => ({ isPending: false, mutate: vi.fn() }),
}))
vi.mock('app/[locale]/hemi-earn/_hooks/useRemoteFailedState', () => ({
  useRemoteFailedState: () => ({ category: undefined, show: true }),
}))
vi.mock(
  'app/[locale]/hemi-earn/_components/transactionsSection/transactionDrawer/useTxDrawerQueryString',
  () => ({ useTxDrawerQueryString: () => [undefined, vi.fn()] }),
)
vi.mock('components/submitWhenConnected', () => ({
  SubmitWhenConnected: ({ submitButton }: { submitButton: ReactNode }) =>
    submitButton,
}))

describe('RemoteFailedCta', function () {
  it('disables retry but allows returning funds while the deposit gate checks', async function () {
    vi.mocked(useCanDepositForTransaction).mockReturnValue({ kind: 'checking' })

    const screen = await render(
      <IntlProvider locale="en" messages={en}>
        <RemoteFailedCta transaction={baseTx} />
      </IntlProvider>,
    )

    await expect
      .element(screen.getByRole('button', { name: 'Retry' }))
      .toBeDisabled()
    await expect
      .element(screen.getByRole('button', { name: 'Return funds' }))
      .toBeEnabled()
  })
})
