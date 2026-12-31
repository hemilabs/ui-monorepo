import { useQueryClient } from '@tanstack/react-query'
import { useConfirmBitcoinDeposit } from 'app/[locale]/tunnel/_hooks/useBtcTunnel'
import { Button } from 'components/button'
import { useBitcoinBalance } from 'hooks/useBitcoinBalance'
import { useTunnelHistory } from 'hooks/useTunnelHistory'
import { useUmami } from 'hooks/useUmami'
import { type SubmitEvent, useEffect, useState } from 'react'
import { type BtcDepositOperation, BtcDepositStatus } from 'types/tunnel'
import { useTranslations } from 'use-intl'
import { useAccount } from 'wagmi'

import { DrawerCallToAction } from './reviewOperation/drawerCallToAction'

type OperationStatus = 'idle' | 'rejected'

type Props = {
  deposit: BtcDepositOperation
}

export const ConfirmBtcDeposit = function ({ deposit }: Props) {
  const {
    confirmBitcoinDeposit,
    confirmBitcoinDepositError,
    confirmBitcoinDepositReceipt,
    confirmBitcoinDepositReceiptError,
  } = useConfirmBitcoinDeposit(deposit)

  const [operationStatus, setOperationStatus] =
    useState<OperationStatus>('idle')
  const t = useTranslations()
  const { address } = useAccount()
  const { updateDeposit } = useTunnelHistory()
  const { track } = useUmami()
  const { queryKey: btcBalanceQueryKey } = useBitcoinBalance()
  const queryClient = useQueryClient()

  const isConfirming =
    deposit.status === BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMING

  useEffect(
    function handleTransactionSuccess() {
      if (confirmBitcoinDepositReceipt?.status === 'success') {
        // This is needed to invalidate the balance query
        // so the balance is updated in the UI instantly
        queryClient.invalidateQueries({ queryKey: btcBalanceQueryKey })
        track?.('btc - confirm dep success')
      }
    },
    [btcBalanceQueryKey, confirmBitcoinDepositReceipt, queryClient, track],
  )

  useEffect(
    function handleUserRejection() {
      if (confirmBitcoinDepositError && isConfirming) {
        setOperationStatus('rejected')
      }
    },
    [confirmBitcoinDepositError, isConfirming, setOperationStatus],
  )

  useEffect(
    function handleTransactionFailure() {
      if (confirmBitcoinDepositReceiptError && isConfirming) {
        updateDeposit({
          address,
          deposit,
          updates: {
            status: BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMATION_TX_FAILED,
          },
        })
        track?.('btc - confirm dep failed')
      }
    },
    [
      address,
      confirmBitcoinDepositReceiptError,
      deposit,
      isConfirming,
      track,
      updateDeposit,
    ],
  )

  const isReadyToConfirm = [
    BtcDepositStatus.READY_TO_MANUAL_CONFIRM,
    BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMATION_TX_FAILED,
  ].includes(deposit.status)

  const handleConfirm = function (e: SubmitEvent) {
    e.preventDefault()
    if (!isReadyToConfirm) {
      return
    }
    updateDeposit({
      address,
      deposit,
      updates: {
        // clear any past confirmation transaction hashes, in case user is retrying.
        confirmationTransactionHash: undefined,
        status: BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMING,
      },
    })
    confirmBitcoinDeposit()

    track?.('btc - confirm dep started')
  }

  const getText = function () {
    if (isConfirming) {
      return 'confirming-deposit-manually'
    }
    if (
      operationStatus === 'rejected' ||
      deposit.status === BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMATION_TX_FAILED
    ) {
      return 'try-again'
    }
    return 'confirm-deposit-manually'
  }

  return (
    <DrawerCallToAction
      onSubmit={handleConfirm}
      submitButton={
        <Button
          disabled={!isReadyToConfirm || isConfirming}
          size="small"
          type="submit"
        >
          {t(`tunnel-page.submit-button.${getText()}`)}
        </Button>
      }
    />
  )
}
