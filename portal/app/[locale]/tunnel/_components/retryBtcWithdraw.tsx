import { useWithdrawBitcoin } from 'app/[locale]/tunnel/_hooks/useBtcTunnel'
import { Button } from 'components/button'
import { type SubmitEvent, useEffect, useState } from 'react'
import { ToBtcWithdrawOperation } from 'types/tunnel'
import { useTranslations } from 'use-intl'
import { useAccount } from 'wagmi'

import { DrawerCallToAction } from './reviewOperation/drawerCallToAction'

type OperationStatus = 'idle' | 'withdrawing'

type Props = {
  withdrawal: ToBtcWithdrawOperation
}

export const RetryBtcWithdraw = function ({ withdrawal }: Props) {
  const [operation, setOperationStatus] = useState<OperationStatus>('idle')

  const { address } = useAccount()
  const t = useTranslations('tunnel-page.submit-button')

  const { withdrawBitcoin, withdrawError } = useWithdrawBitcoin()

  const isWithdrawing = operation === 'withdrawing'

  // Success and failure are not needed to be handled here, as a new tx hash is generated, so this component
  // is unmounted and a "new" withdrawal cycle starts
  useEffect(
    function handleUserRejection() {
      if (withdrawError && isWithdrawing) {
        setOperationStatus('idle')
      }
    },
    [isWithdrawing, setOperationStatus, withdrawError],
  )

  const handleRetry = function (e: SubmitEvent) {
    e.preventDefault()
    // once the user confirms the withdraw, the withdrawal will change its state
    // and this component gets unmounted
    setOperationStatus('withdrawing')
    const { grossAmount, l1ChainId, l2ChainId, to } = withdrawal

    withdrawBitcoin({
      amount: BigInt(grossAmount),
      btcAddress: to,
      hemiAddress: address!,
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
    />
  )
}
