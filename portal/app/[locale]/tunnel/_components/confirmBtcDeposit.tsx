import * as Sentry from '@sentry/react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from 'components/button'
import { getTokenBalanceQueryKey } from 'hooks/useBalance'
import { useConfirmBitcoinDeposit } from 'hooks/useBtcTunnel'
import { useTunnelHistory } from 'hooks/useTunnelHistory'
import { useUmami } from 'hooks/useUmami'
import { type FormEvent, useEffect, useMemo, useState } from 'react'
import { type BtcDepositOperation, BtcDepositStatus } from 'types/tunnel'
import { useTranslations } from 'use-intl'
import { isUserRejection } from 'utils/isUserRejection'
import { useAccount } from 'wagmi'

import { DrawerCallToAction } from './reviewOperation/drawerCallToAction'

type OperationStatus = 'idle' | 'rejected' | 'submitting' | 'unexpected'

type Props = {
  deposit: BtcDepositOperation
  onFailureChange?: (failed: boolean) => void
}

export const ConfirmBtcDeposit = function ({
  deposit,
  onFailureChange,
}: Props) {
  const {
    confirmBitcoinDeposit,
    confirmBitcoinDepositError,
    confirmBitcoinDepositReceipt,
    confirmBitcoinDepositReceiptError,
  } = useConfirmBitcoinDeposit(deposit)

  const [operationStatus, setOperationStatus] =
    useState<OperationStatus>('idle')
  const t = useTranslations()
  const { updateDeposit } = useTunnelHistory()
  const { track } = useUmami()
  const { address } = useAccount()
  const erc20BalanceQueryKey = useMemo(
    () =>
      getTokenBalanceQueryKey({
        account: address,
        chainId: deposit.l2ChainId,
        tokenAddress: deposit.l2Token,
      }),
    [address, deposit.l2ChainId, deposit.l2Token],
  )
  const queryClient = useQueryClient()

  const isConfirming =
    deposit.status === BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMING

  useEffect(
    function handleTransactionSuccess() {
      if (confirmBitcoinDepositReceipt?.status === 'success') {
        // This is needed to invalidate the balance query
        // so the balance is updated in the UI instantly
        queryClient.invalidateQueries({ queryKey: erc20BalanceQueryKey })
        track?.('btc - confirm dep success')
      }
    },
    [confirmBitcoinDepositReceipt, erc20BalanceQueryKey, queryClient, track],
  )

  useEffect(
    function handleMutationFailure() {
      if (confirmBitcoinDepositError && operationStatus === 'submitting') {
        onFailureChange?.(true)
        if (isUserRejection(confirmBitcoinDepositError)) {
          setOperationStatus('rejected')
          return
        }
        setOperationStatus('unexpected')
        Sentry.captureException(confirmBitcoinDepositError)
      }
    },
    [confirmBitcoinDepositError, onFailureChange, operationStatus],
  )

  useEffect(
    function handleTransactionFailure() {
      if (confirmBitcoinDepositReceiptError && isConfirming) {
        setOperationStatus('unexpected')
        updateDeposit(deposit, {
          status: BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMATION_TX_FAILED,
        })
        Sentry.captureException(confirmBitcoinDepositReceiptError)
        track?.('btc - confirm dep failed')
      }
    },
    [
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

  const handleConfirm = function (e: FormEvent) {
    e.preventDefault()
    if (!isReadyToConfirm) {
      return
    }
    onFailureChange?.(false)
    setOperationStatus('submitting')
    updateDeposit(deposit, {
      // clear any past confirmation transaction hashes, in case user is retrying.
      confirmationTransactionHash: undefined,
      status: BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMING,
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
      operationStatus === 'unexpected' ||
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
      unexpectedError={operationStatus === 'unexpected'}
    />
  )
}
