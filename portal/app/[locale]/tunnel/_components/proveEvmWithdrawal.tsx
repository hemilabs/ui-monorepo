import { Button } from 'components/button'
import { type SubmitEvent, useContext } from 'react'
import { MessageStatus, ToEvmWithdrawOperation } from 'types/tunnel'
import { useTranslations } from 'use-intl'

import { ToEvmWithdrawalContext } from '../_context/toEvmWithdrawalContext'
import { useProveTransaction } from '../_hooks/useProveTransaction'

import { DrawerCallToAction } from './reviewOperation/drawerCallToAction'

type Props = {
  withdrawal: ToEvmWithdrawOperation
}

export const ProveWithdrawal = function ({ withdrawal }: Props) {
  const [operationStatus, setOperationStatus] = useContext(
    ToEvmWithdrawalContext,
  )
  const { mutate: proveWithdrawal } = useProveTransaction({
    on(emitter) {
      emitter.on('user-signed-prove-error', () =>
        setOperationStatus('rejected'),
      )
      emitter.on('prove-failed', () => setOperationStatus('failed'))
      emitter.on('prove-failed-validation', () => setOperationStatus('failed'))
      emitter.on('prove-transaction-succeeded', () =>
        setOperationStatus('idle'),
      )
      emitter.on('prove-transaction-reverted', () =>
        setOperationStatus('failed'),
      )
      emitter.on('unexpected-error', () => setOperationStatus('failed'))
    },
    withdrawal,
  })
  const t = useTranslations('tunnel-page.submit-button')

  const isProving = operationStatus === 'proving'

  const handleProve = function (e: SubmitEvent) {
    e.preventDefault()
    setOperationStatus('proving')
    proveWithdrawal(undefined, {
      onError: () => setOperationStatus('failed'),
    })
  }

  const getText = function () {
    if (isProving) {
      return 'proving-withdrawal'
    }
    if (['failed', 'rejected'].includes(operationStatus)) {
      return 'try-again'
    }
    return 'prove-withdrawal'
  }

  const isReadyToProve = withdrawal.status === MessageStatus.READY_TO_PROVE

  return (
    <DrawerCallToAction
      onSubmit={handleProve}
      submitButton={
        <Button
          disabled={!isReadyToProve || isProving}
          size="small"
          type="submit"
        >
          {t(getText())}
        </Button>
      }
    />
  )
}
