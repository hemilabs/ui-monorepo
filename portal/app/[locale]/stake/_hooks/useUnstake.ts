import { useEnsureConnectedTo } from '@hemilabs/react-hooks/useEnsureConnectedTo'
import * as Sentry from '@sentry/react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getTokenBalanceQueryKey } from 'hooks/useBalance'
import { useHemiClient, useHemiWalletClient } from 'hooks/useHemiClient'
import { useNetworkType } from 'hooks/useNetworkType'
import { useUmami } from 'hooks/useUmami'
import { useState } from 'react'
import {
  StakeToken,
  UnstakeStatusEnum,
  type UnstakeStatusEnumType,
} from 'types/stake'
import { useTranslations } from 'use-intl'
import { isUserRejection } from 'utils/isUserRejection'
import { unstake, UnstakeValidationError } from 'utils/stake'
import { parseTokenUnits } from 'utils/token'
import { Hash } from 'viem'
import { useAccount } from 'wagmi'

import { getStakedBalanceQueryKey } from './useStakedBalance'

export const useUnstake = function (token: StakeToken) {
  const { address } = useAccount()
  const ensureConnectedTo = useEnsureConnectedTo()
  const hemiPublicClient = useHemiClient()
  const { hemiWalletClient } = useHemiWalletClient()
  const [networkType] = useNetworkType()
  const balanceQueryKey = getTokenBalanceQueryKey({
    account: address,
    chainId: token.chainId,
    tokenAddress: token.address,
  })
  const t = useTranslations()

  // Use this state to prevent multiple submissions, and force the animation to run
  // as quickly as the user clicks the button
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [unstakeStatus, setUnstakeStatus] = useState<
    UnstakeStatusEnumType | undefined
  >(undefined)

  const [unStakeTransactionHash, setUnstakeTransactionHash] = useState<
    Hash | undefined
  >(undefined)
  const [unstakeError, setUnstakeError] = useState(false)

  const queryClient = useQueryClient()
  const { track } = useUmami()

  const stakedBalanceQueryKey = getStakedBalanceQueryKey({
    address,
    networkType,
    token,
  })

  const { mutate } = useMutation({
    async mutationFn({ amountInput }: { amountInput: string }) {
      if (!address) {
        throw new Error('Not connected')
      }

      await ensureConnectedTo(token.chainId)

      setIsSubmitting(true)
      track?.('stake - unstake started')

      const amountUnits = parseTokenUnits(amountInput, token)

      await unstake({
        amountInput,
        forAccount: address,
        hemiPublicClient,
        hemiWalletClient,
        onUnstake: () => setUnstakeStatus(UnstakeStatusEnum.UNSTAKE_TX_PENDING),
        onUnstakeConfirmed() {
          setUnstakeStatus(UnstakeStatusEnum.UNSTAKE_TX_CONFIRMED)

          // optimistically update staked position and token balance
          queryClient.setQueryData<bigint>(balanceQueryKey, old =>
            old === undefined ? old : old + amountUnits,
          )
          queryClient.setQueryData<bigint>(stakedBalanceQueryKey, old =>
            old === undefined ? old : old - amountUnits,
          )

          track?.('stake - unstake success')
        },
        onUnstakeFailed() {
          setUnstakeStatus(UnstakeStatusEnum.UNSTAKE_TX_FAILED)
          track?.('stake - unstake failed')
        },
        onUserRejectedUnstake: () =>
          setUnstakeStatus(UnstakeStatusEnum.UNSTAKE_TX_FAILED),
        onUserSignedUnstake: (unstakeTxHash: Hash) =>
          setUnstakeTransactionHash(unstakeTxHash),
        t,
        token,
      })
    },
    onError(error: unknown) {
      setUnstakeStatus(status =>
        status === undefined ? status : UnstakeStatusEnum.UNSTAKE_TX_FAILED,
      )
      if (
        !isUserRejection(error) &&
        !(error instanceof UnstakeValidationError)
      ) {
        setUnstakeError(true)
        Sentry.captureException(error)
      }
    },
    onMutate() {
      setUnstakeError(false)
    },
    onSettled() {
      setIsSubmitting(false)
      return Promise.all([
        // invalidate the erc20 balance
        queryClient.invalidateQueries({ queryKey: balanceQueryKey }),
        // Invalidate the staked balance query to refetch the new balance
        queryClient.invalidateQueries({
          queryKey: stakedBalanceQueryKey,
        }),
      ])
    },
  })

  return {
    isSubmitting,
    unstake: mutate,
    unstakeError,
    unstakeStatus,
    unStakeTransactionHash,
  }
}
