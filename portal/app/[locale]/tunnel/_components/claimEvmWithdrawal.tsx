import { Button } from 'components/button'
import { type SubmitEvent, useContext } from 'react'
import { MessageStatus, ToEvmWithdrawOperation } from 'types/tunnel'
import { useTranslations } from 'use-intl'

import { ToEvmWithdrawalContext } from '../_context/toEvmWithdrawalContext'
import { useClaimTransaction } from '../_hooks/useClaimTransaction'

import { DrawerCallToAction } from './reviewOperation/drawerCallToAction'

type Props = {
  withdrawal: ToEvmWithdrawOperation
}

export const ClaimEvmWithdrawal = function ({ withdrawal }: Props) {
  const [operationStatus, setOperationStatus] = useContext(
    ToEvmWithdrawalContext,
  )

  const { mutate: claimWithdrawal } = useClaimTransaction({
    on(emitter) {
      emitter.on('user-signed-finalize-error', () =>
        setOperationStatus('rejected'),
      )
      emitter.on('finalize-failed', () => setOperationStatus('failed'))
      emitter.on('finalize-failed-validation', () =>
        setOperationStatus('failed'),
      )
      emitter.on('finalize-transaction-succeeded', () =>
        setOperationStatus('idle'),
      )
      emitter.on('finalize-transaction-reverted', () =>
        setOperationStatus('failed'),
      )
      emitter.on('unexpected-error', () => setOperationStatus('failed'))
    },
    withdrawal,
  })

  const t = useTranslations('tunnel-page.submit-button')

  const isClaiming = operationStatus === 'claiming'

  const handleClaim = function (e: SubmitEvent) {
    e.preventDefault()
    setOperationStatus('claiming')
    claimWithdrawal(undefined, {
      onError: () => setOperationStatus('failed'),
    })
  }

  const getText = function () {
    if (isClaiming) {
      return 'claiming-withdrawal'
    }
    if (['failed', 'rejected'].includes(operationStatus)) {
      return 'try-again'
    }
    return 'claim-withdrawal'
  }

  const isReadyToClaim = withdrawal.status === MessageStatus.READY_FOR_RELAY

  return (
    <DrawerCallToAction
      onSubmit={handleClaim}
      submitButton={
        <Button
          disabled={!isReadyToClaim || isClaiming}
          size="small"
          type="submit"
        >
          {t(getText())}
        </Button>
      }
    />
  )
}
