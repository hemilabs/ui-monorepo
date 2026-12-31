import { ProveWithdrawal } from 'app/[locale]/tunnel/_components/proveEvmWithdrawal'
import { ToEvmWithdrawalProvider } from 'app/[locale]/tunnel/_context/toEvmWithdrawalContext'
import en from 'messages/en.json'
import { type ReactNode } from 'react'
import { MessageStatus, type ToEvmWithdrawOperation } from 'types/tunnel'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { createEmitterMutation } from '../../../../createEmitterMutation'

const { useProveTransaction } = vi.hoisted(() => ({
  useProveTransaction: vi.fn(),
}))

vi.mock('app/[locale]/tunnel/_hooks/useProveTransaction', () => ({
  useProveTransaction,
}))
vi.mock('components/submitWhenConnected', () => ({
  SubmitWhenConnected: ({ submitButton }: { submitButton: ReactNode }) =>
    submitButton,
}))

const renderProve = async function () {
  const mutation = createEmitterMutation()
  useProveTransaction.mockImplementation(mutation.hook)
  const screen = await render(
    <IntlProvider locale="en" messages={en}>
      <ToEvmWithdrawalProvider>
        <ProveWithdrawal
          withdrawal={
            { status: MessageStatus.READY_TO_PROVE } as ToEvmWithdrawOperation
          }
        />
      </ToEvmWithdrawalProvider>
    </IntlProvider>,
  )
  await screen.getByRole('button', { name: 'Prove withdrawal' }).click()
  await expect
    .element(screen.getByRole('button', { name: 'Proving...' }))
    .toBeDisabled()
  return { mutation, screen }
}

describe('ProveWithdrawal', function () {
  it.each(['prove-failed', 'prove-failed-validation'])(
    'should offer a retry after %s',
    async function (event) {
      const { mutation, screen } = await renderProve()
      mutation.emit(event)
      await expect
        .element(screen.getByRole('button', { name: 'Try again' }))
        .toBeEnabled()
    },
  )

  it('should offer a retry when the mutation throws', async function () {
    const { mutation, screen } = await renderProve()
    mutation.throwBeforeEmitter()
    await expect
      .element(screen.getByRole('button', { name: 'Try again' }))
      .toBeEnabled()
  })
})
