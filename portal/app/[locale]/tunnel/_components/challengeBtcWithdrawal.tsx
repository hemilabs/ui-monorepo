import { useNativeBalance } from '@hemilabs/react-hooks/useNativeBalance'
import * as Sentry from '@sentry/react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from 'components/button'
import { getTokenBalanceQueryKey } from 'hooks/useBalance'
import { useChallengeBitcoinWithdrawal } from 'hooks/useBtcTunnel'
import { useTunnelHistory } from 'hooks/useTunnelHistory'
import { useUmami } from 'hooks/useUmami'
import { type FormEvent, useEffect, useMemo, useState } from 'react'
import { BtcWithdrawStatus, ToBtcWithdrawOperation } from 'types/tunnel'
import { useTranslations } from 'use-intl'
import { isUserRejection } from 'utils/isUserRejection'
import { useAccount } from 'wagmi'

import { DrawerCallToAction } from './reviewOperation/drawerCallToAction'

type OperationStatus = 'idle' | 'rejected' | 'submitting' | 'unexpected'

type Props = {
  onFailureChange?: (failed: boolean) => void
  withdrawal: ToBtcWithdrawOperation
}

export const ChallengeBtcWithdrawal = function ({
  onFailureChange,
  withdrawal,
}: Props) {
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
    function handleMutationFailure() {
      if (challengeError && operationStatus === 'submitting') {
        onFailureChange?.(true)
        if (isUserRejection(challengeError)) {
          setOperationStatus('rejected')
          return
        }
        setOperationStatus('unexpected')
        Sentry.captureException(challengeError)
      }
    },
    [challengeError, onFailureChange, operationStatus],
  )

  useEffect(
    function handleTxFailure() {
      if (challengeReceiptError && isChallenging) {
        setOperationStatus('unexpected')
        updateWithdrawal(withdrawal, {
          status: BtcWithdrawStatus.CHALLENGE_FAILED,
        })
        Sentry.captureException(challengeReceiptError)
        track?.('btc - challenge failed')
      }
    },
    [challengeReceiptError, isChallenging, updateWithdrawal, track, withdrawal],
  )

  const handleChallenge = function (e: FormEvent) {
    e.preventDefault()
    onFailureChange?.(false)
    setOperationStatus('submitting')
    updateWithdrawal(withdrawal, {
      status: BtcWithdrawStatus.CHALLENGE_IN_PROGRESS,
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
      operationStatus === 'unexpected' ||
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
      unexpectedError={operationStatus === 'unexpected'}
    />
  )
}
