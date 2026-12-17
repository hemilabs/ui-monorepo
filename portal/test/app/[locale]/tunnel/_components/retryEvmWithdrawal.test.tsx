import { RetryEvmWithdrawal } from 'app/[locale]/tunnel/_components/retryEvmWithdrawal'
import { ToEvmWithdrawalProvider } from 'app/[locale]/tunnel/_context/toEvmWithdrawalContext'
import en from 'messages/en.json'
import { type ReactNode } from 'react'
import { type ToEvmWithdrawOperation } from 'types/tunnel'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { createEmitterMutation } from '../../../../createEmitterMutation'

const { useWithdraw } = vi.hoisted(() => ({ useWithdraw: vi.fn() }))

vi.mock('app/[locale]/tunnel/_hooks/useWithdraw', () => ({ useWithdraw }))
vi.mock('components/submitWhenConnected', () => ({
  SubmitWhenConnected: ({ submitButton }: { submitButton: ReactNode }) =>
    submitButton,
}))
vi.mock('hooks/useToken', () => ({
  useToken: () => ({ data: { decimals: 18 } }),
}))

const renderRetry = async function () {
  const mutation = createEmitterMutation()
  useWithdraw.mockImplementation(mutation.hook)
  const screen = await render(
    <IntlProvider locale="en" messages={en}>
      <ToEvmWithdrawalProvider>
        <RetryEvmWithdrawal
          withdrawal={{ amount: '1' } as ToEvmWithdrawOperation}
        />
      </ToEvmWithdrawalProvider>
    </IntlProvider>,
  )
  await screen.getByRole('button', { name: 'Try again' }).click()
  await expect
    .element(screen.getByRole('button', { name: 'Withdrawing...' }))
    .toBeDisabled()
  return { mutation, screen }
}

describe('RetryEvmWithdrawal', function () {
  it.each([
    'withdraw-failed',
    'withdraw-failed-validation',
    'unexpected-error',
  ])('should offer a retry after %s', async function (event) {
    const { mutation, screen } = await renderRetry()
    mutation.emit(event)
    await expect
      .element(screen.getByRole('button', { name: 'Try again' }))
      .toBeEnabled()
  })

  it('should offer a retry when the mutation throws', async function () {
    const { mutation, screen } = await renderRetry()
    mutation.throwBeforeEmitter()
    await expect
      .element(screen.getByRole('button', { name: 'Try again' }))
      .toBeEnabled()
  })
})
