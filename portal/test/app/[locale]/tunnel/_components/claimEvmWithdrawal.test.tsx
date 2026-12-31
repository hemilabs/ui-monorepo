import { ClaimEvmWithdrawal } from 'app/[locale]/tunnel/_components/claimEvmWithdrawal'
import { ToEvmWithdrawalProvider } from 'app/[locale]/tunnel/_context/toEvmWithdrawalContext'
import en from 'messages/en.json'
import { type ReactNode } from 'react'
import { MessageStatus, type ToEvmWithdrawOperation } from 'types/tunnel'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { createEmitterMutation } from '../../../../createEmitterMutation'

const { useClaimTransaction } = vi.hoisted(() => ({
  useClaimTransaction: vi.fn(),
}))

vi.mock('app/[locale]/tunnel/_hooks/useClaimTransaction', () => ({
  useClaimTransaction,
}))
vi.mock('components/submitWhenConnected', () => ({
  SubmitWhenConnected: ({ submitButton }: { submitButton: ReactNode }) =>
    submitButton,
}))

const renderClaim = async function () {
  const mutation = createEmitterMutation()
  useClaimTransaction.mockImplementation(mutation.hook)
  const screen = await render(
    <IntlProvider locale="en" messages={en}>
      <ToEvmWithdrawalProvider>
        <ClaimEvmWithdrawal
          withdrawal={
            { status: MessageStatus.READY_FOR_RELAY } as ToEvmWithdrawOperation
          }
        />
      </ToEvmWithdrawalProvider>
    </IntlProvider>,
  )
  await screen.getByRole('button', { name: 'Claim Withdrawal' }).click()
  await expect
    .element(screen.getByRole('button', { name: 'Claiming Withdrawal...' }))
    .toBeDisabled()
  return { mutation, screen }
}

describe('ClaimEvmWithdrawal', function () {
  it.each(['finalize-failed', 'finalize-failed-validation'])(
    'should offer a retry after %s',
    async function (event) {
      const { mutation, screen } = await renderClaim()
      mutation.emit(event)
      await expect
        .element(screen.getByRole('button', { name: 'Try again' }))
        .toBeEnabled()
    },
  )

  it('should offer a retry when the mutation throws', async function () {
    const { mutation, screen } = await renderClaim()
    mutation.throwBeforeEmitter()
    await expect
      .element(screen.getByRole('button', { name: 'Try again' }))
      .toBeEnabled()
  })
})
