import { useNativeBalance } from '@hemilabs/react-hooks/useNativeBalance'
import { useQueryClient } from '@tanstack/react-query'
import { useChallengeBitcoinWithdrawal } from 'app/[locale]/tunnel/_hooks/useBtcTunnel'
import { Button } from 'components/button'
import { getTokenBalanceQueryKey } from 'hooks/useBalance'
import { useTunnelHistory } from 'hooks/useTunnelHistory'
import { useUmami } from 'hooks/useUmami'
import { type SubmitEvent, useEffect, useMemo, useRef, useState } from 'react'
import { BtcWithdrawStatus, ToBtcWithdrawOperation } from 'types/tunnel'
import { useTranslations } from 'use-intl'
import { type Hash } from 'viem'
import { useAccount } from 'wagmi'

import { DrawerCallToAction } from './reviewOperation/drawerCallToAction'

type OperationStatus = 'idle' | 'rejected'

type Props = {
  withdrawal: ToBtcWithdrawOperation
}

export const ChallengeBtcWithdrawal = function ({ withdrawal }: Props) {
  const {
    challengeError,
    challengeReceipt,
    challengeReceiptError,
    challengeWithdrawal,
  } = useChallengeBitcoinWithdrawal(withdrawal)
  const { updateWithdrawal } = useTunnelHistory()
  const [operationStatus, setOperationStatus] =
    useState<OperationStatus>('idle')

  const t = useTranslations('tunnel-page')
  const { track } = useUmami()
  const { address } = useAccount()
  const erc20BalanceQueryKey = useMemo(
    () =>
      getTokenBalanceQueryKey({
        account: address,
        chainId: withdrawal.l2ChainId,
        tokenAddress: withdrawal.l2Token,
      }),
    [address, withdrawal.l2ChainId, withdrawal.l2Token],
  )
  const { queryKey: nativeTokenBalanceQueryKey } = useNativeBalance(
    withdrawal.l2ChainId,
  )
  const queryClient = useQueryClient()
  const trackedFailureHash = useRef<Hash | null | undefined>(null)

  const isChallenging =
    withdrawal.status === BtcWithdrawStatus.CHALLENGE_IN_PROGRESS

  useEffect(
    function handleTxSuccess() {
      if (challengeReceipt?.status === 'success') {
        // This is needed to invalidate the balance query
        // so the balance is updated in the UI instantly
        queryClient.invalidateQueries({ queryKey: erc20BalanceQueryKey })
        queryClient.invalidateQueries({
          queryKey: nativeTokenBalanceQueryKey,
        })

        track?.('btc - challenge success')
      }
    },
    [
      erc20BalanceQueryKey,
      challengeReceipt,
      nativeTokenBalanceQueryKey,
      queryClient,
      track,
    ],
  )

  useEffect(
    function handleUserRejection() {
      if (challengeError && isChallenging) {
        setOperationStatus('rejected')
      }
    },
    [challengeError, isChallenging, setOperationStatus],
  )

  useEffect(
    function handleTxFailure() {
      if (challengeReceiptError && isChallenging) {
        updateWithdrawal({
          address,
          updates: { status: BtcWithdrawStatus.CHALLENGE_FAILED },
          withdrawal,
        })
      }
    },
    [
      address,
      challengeReceiptError,
      isChallenging,
      updateWithdrawal,
      withdrawal,
    ],
  )

  useEffect(
    function trackTxFailure() {
      if (
        !challengeReceiptError ||
        trackedFailureHash.current === withdrawal.challengeTxHash
      ) {
        return
      }
      trackedFailureHash.current = withdrawal.challengeTxHash
      track?.('btc - challenge failed')
    },
    [challengeReceiptError, track, withdrawal.challengeTxHash],
  )

  const handleChallenge = function (e: SubmitEvent) {
    e.preventDefault()
    updateWithdrawal({
      address,
      updates: { status: BtcWithdrawStatus.CHALLENGE_IN_PROGRESS },
      withdrawal,
    })
    challengeWithdrawal()
    track?.('btc - challenge started')
  }

  const getText = function () {
    if (isChallenging) {
      return 'challenging'
    }
    if (
      operationStatus === 'rejected' ||
      withdrawal.status === BtcWithdrawStatus.CHALLENGE_FAILED
    ) {
      return 'try-again'
    }
    return 'challenge-withdrawal'
  }

  return (
    <DrawerCallToAction
      onSubmit={handleChallenge}
      submitButton={
        <Button disabled={isChallenging} size="small" type="submit">
          {t(`submit-button.${getText()}`)}
        </Button>
      }
    />
  )
}
