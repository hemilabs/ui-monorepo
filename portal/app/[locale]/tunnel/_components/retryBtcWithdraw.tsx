import * as Sentry from '@sentry/react'
import { Button } from 'components/button'
import { useWithdrawBitcoin } from 'hooks/useBtcTunnel'
import { type FormEvent, useEffect, useState } from 'react'
import { ToBtcWithdrawOperation } from 'types/tunnel'
import { useTranslations } from 'use-intl'
import { isUserRejection } from 'utils/isUserRejection'

import { DrawerCallToAction } from './reviewOperation/drawerCallToAction'

type OperationStatus = 'idle' | 'unexpected' | 'withdrawing'

type Props = {
  withdrawal: ToBtcWithdrawOperation
}

export const RetryBtcWithdraw = function ({ withdrawal }: Props) {
  const [operation, setOperationStatus] = useState<OperationStatus>('idle')

  const t = useTranslations('tunnel-page.submit-button')

  const { withdrawBitcoin, withdrawError } = useWithdrawBitcoin()

  const isWithdrawing = operation === 'withdrawing'

  // Success and failure are not needed to be handled here, as a new tx hash is generated, so this component
  // is unmounted and a "new" withdrawal cycle starts
  useEffect(
    function handleUserRejection() {
      if (withdrawError && isWithdrawing) {
        if (isUserRejection(withdrawError)) {
          setOperationStatus('idle')
        } else {
          setOperationStatus('unexpected')
          Sentry.captureException(withdrawError)
        }
      }
    },
    [isWithdrawing, setOperationStatus, withdrawError],
  )

  const handleRetry = function (e: FormEvent) {
    e.preventDefault()
    // once the user confirms the withdraw, the withdrawal will change its state
    // and this component gets unmounted
    setOperationStatus('withdrawing')
    const { grossAmount, l1ChainId, l2ChainId, to } = withdrawal

    withdrawBitcoin({
      amount: BigInt(grossAmount),
      btcAddress: to,
      l1ChainId,
      l2ChainId,
    })
  }

  const isReadyToRetry = !!withdrawal.to

  return (
    <DrawerCallToAction
      onSubmit={handleRetry}
      submitButton={
        <Button disabled={!isReadyToRetry || isWithdrawing} size="small">
          {t(isWithdrawing ? 'withdrawing' : 'try-again')}
        </Button>
      }
      unexpectedError={operation === 'unexpected'}
    />
  )
}
