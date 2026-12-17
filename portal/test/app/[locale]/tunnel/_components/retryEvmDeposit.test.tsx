import { RetryEvmDeposit } from 'app/[locale]/tunnel/_components/retryEvmDeposit'
import { ToEvmWithdrawalProvider } from 'app/[locale]/tunnel/_context/toEvmWithdrawalContext'
import en from 'messages/en.json'
import { type ReactNode } from 'react'
import { type EvmDepositOperation } from 'types/tunnel'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { createEmitterMutation } from '../../../../createEmitterMutation'

const { useDeposit } = vi.hoisted(() => ({ useDeposit: vi.fn() }))

vi.mock('app/[locale]/tunnel/_hooks/useDeposit', () => ({ useDeposit }))
vi.mock('components/submitWhenConnected', () => ({
  SubmitWhenConnected: ({ submitButton }: { submitButton: ReactNode }) =>
    submitButton,
}))
vi.mock('hooks/useToken', () => ({
  useToken: () => ({ data: { decimals: 18 } }),
}))

const renderRetry = async function () {
  const mutation = createEmitterMutation()
  useDeposit.mockImplementation(mutation.hook)
  const screen = await render(
    <IntlProvider locale="en" messages={en}>
      <ToEvmWithdrawalProvider>
        <RetryEvmDeposit deposit={{ amount: '1' } as EvmDepositOperation} />
      </ToEvmWithdrawalProvider>
    </IntlProvider>,
  )
  await screen.getByRole('button', { name: 'Try again' }).click()
  await expect
    .element(screen.getByRole('button', { name: 'Depositing...' }))
    .toBeDisabled()
  return { mutation, screen }
}

describe('RetryEvmDeposit', function () {
  it('should offer a retry when the mutation throws', async function () {
    const { mutation, screen } = await renderRetry()
    mutation.throwBeforeEmitter()
    await expect
      .element(screen.getByRole('button', { name: 'Try again' }))
      .toBeEnabled()
  })
})
