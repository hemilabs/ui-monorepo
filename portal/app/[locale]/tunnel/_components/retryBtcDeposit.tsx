import * as Sentry from '@sentry/react'
import { Button } from 'components/button'
import { useDepositBitcoin } from 'hooks/useBtcTunnel'
import { useUmami } from 'hooks/useUmami'
import { type FormEvent, useEffect, useState } from 'react'
import { BtcDepositOperation, BtcDepositStatus } from 'types/tunnel'
import { useTranslations } from 'use-intl'
import { isUserRejection } from 'utils/isUserRejection'
import { useAccount } from 'wagmi'

import { DrawerCallToAction } from './reviewOperation/drawerCallToAction'

type OperationStatus = 'idle' | 'rejected' | 'submitting' | 'unexpected'

type Props = {
  deposit: BtcDepositOperation
}

export const RetryBtcDeposit = function ({ deposit }: Props) {
  const { address } = useAccount()
  const {
    clearDepositState,
    depositBitcoin,
    depositError,
    depositReceiptError,
  } = useDepositBitcoin()
  const t = useTranslations('common')
  const [operationStatus, setOperationStatus] =
    useState<OperationStatus>('idle')
  const { track } = useUmami()

  const isDepositing = operationStatus === 'submitting'

  // Success and failure are not needed to be handled here, as a new tx hash is generated, so this component
  // is unmounted and a "new" withdrawal cycle starts
  useEffect(
    function handleUserRejection() {
      if (depositError && isDepositing) {
        if (isUserRejection(depositError)) {
          setOperationStatus('rejected')
        } else {
          setOperationStatus('unexpected')
          Sentry.captureException(depositError)
        }
      }
    },
    [depositError, isDepositing, setOperationStatus],
  )

  useEffect(
    function handleTxFailure() {
      if (depositReceiptError && isDepositing) {
        track?.('btc - dep failed')
      }
    },
    [depositReceiptError, isDepositing, track],
  )

  const handleRetry = function (e: FormEvent) {
    e.preventDefault()
    clearDepositState()
    setOperationStatus('submitting')

    depositBitcoin({
      hemiAddress: address!,
      l1ChainId: deposit.l1ChainId,
      l2ChainId: deposit.l2ChainId,
      satoshis: Number(deposit.grossAmount),
    })
    track?.('btc - dep started')
  }

  const getText = function () {
    if (isDepositing) {
      return 'depositing'
    }
    if (
      operationStatus === 'rejected' ||
      deposit.status === BtcDepositStatus.BTC_TX_FAILED
    ) {
      return 'try-again'
    }
    return 'deposit'
  }

  return (
    <DrawerCallToAction
      onSubmit={handleRetry}
      submitButton={
        <Button disabled={isDepositing} size="small">
          {t(getText())}
        </Button>
      }
      unexpectedError={operationStatus === 'unexpected'}
    />
  )
}
