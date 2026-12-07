import { useEnsureConnectedTo } from '@hemilabs/react-hooks/useEnsureConnectedTo'
import { useNativeBalance } from '@hemilabs/react-hooks/useNativeBalance'
import { useUpdateNativeBalanceAfterReceipt } from '@hemilabs/react-hooks/useUpdateNativeBalanceAfterReceipt'
import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { EventEmitter } from 'events'
import { getTokenBalanceQueryKey } from 'hooks/useBalance'
import { useHemi } from 'hooks/useHemi'
import { useHemiClient, useHemiWalletClient } from 'hooks/useHemiClient'
import { hemiTokenMap, useHemiToken } from 'hooks/useHemiToken'
import { useTokenPrices } from 'hooks/useTokenPrices'
import { useUmami } from 'hooks/useUmami'
import {
  CollectAllRewardsDashboardStatus,
  type CollectAllRewardsDashboardOperation,
  type CollectAllRewardsStep,
} from 'types/stakingDashboard'
import type { ClaimFromEvents } from 've-hemi-epoch-rewards'
import { claimFrom } from 've-hemi-epoch-rewards/actions'
import { useAccount } from 'wagmi'

import {
  markClaimWindowAsClaimed,
  sortClaimsByValue,
} from '../_utils/claimableRewards'

import { useClaimablePositions } from './useClaimablePositions'
import { useDrawerStakingQueryString } from './useDrawerStakingQueryString'
import {
  getEpochClaimableRewardsQueryKeyPrefix,
  type useEpochClaimableRewards,
} from './useEpochClaimableRewards'
import { getEpochSystemStateQueryOptions } from './useEpochSystemState'
import { useRewardTokens } from './useRewardTokens'

type ClaimWindows = NonNullable<
  ReturnType<typeof useEpochClaimableRewards>['data']
>

type UseCollectRewards = {
  completedSteps?: CollectAllRewardsStep[]
  on?: (emitter: EventEmitter<ClaimFromEvents>) => void
  tokenIds: bigint[]
  updateCollectRewardsDashboardOperation: (
    payload?: CollectAllRewardsDashboardOperation,
  ) => void
}

// Shared by every claim run, so any of them can tell whether another one is in progress
const collectRewardsMutationKey = ['hemi-stake-collect-rewards']

export const useIsCollectingRewards = () =>
  useIsMutating({ mutationKey: collectRewardsMutationKey }) > 0

/**
 * Claims everything the positions are owed, in as many transactions as it takes.
 *
 * A claim is bounded by epoch x reward token pairs, so a position with a long history
 * cannot be settled in one call. The plan is known before the first signature - it comes
 * from the same windows the claimable figures were quoted over - and every window is
 * reported as its own step so the drawer can follow the whole walk. Windows are sent
 * most valuable first, across every position.
 *
 * The walk stops at the first window the holder does not sign or that reverts. What the
 * earlier windows paid is already theirs, and a retry re-plans over what is left.
 */
export const useCollectRewards = function ({
  completedSteps = [],
  on,
  tokenIds,
  updateCollectRewardsDashboardOperation,
}: UseCollectRewards) {
  const { setDrawerQueryString } = useDrawerStakingQueryString()
  const { track } = useUmami()
  const { address } = useAccount()
  const ensureConnectedTo = useEnsureConnectedTo()
  const queryClient = useQueryClient()
  const hemi = useHemi()
  const hemiClient = useHemiClient()
  const { positions, rewards } = useClaimablePositions(tokenIds)
  const { data: prices } = useTokenPrices()
  const hemiToken = useHemiToken()
  const { tokens: rewardTokens } = useRewardTokens()

  const updateNativeBalanceAfterFees = useUpdateNativeBalanceAfterReceipt(
    hemi.id,
  )

  const { queryKey: nativeTokenBalanceQueryKey } = useNativeBalance(hemi.id)

  const { hemiWalletClient } = useHemiWalletClient()

  const markWindowAsClaimed = async function (
    step: Pick<CollectAllRewardsStep, 'fromEpoch' | 'toEpoch' | 'tokenId'>,
  ) {
    const queryKey = [
      ...getEpochClaimableRewardsQueryKeyPrefix({
        chainId: hemi.id,
        tokenId: step.tokenId,
      }),
      address,
    ]
    await queryClient.cancelQueries({ queryKey })
    queryClient.setQueriesData<ClaimWindows>({ queryKey }, windows =>
      windows ? markClaimWindowAsClaimed(windows, step) : windows,
    )
  }

  return useMutation({
    mutationFn: async function runCollectRewards() {
      const systemState = await queryClient.fetchQuery(
        getEpochSystemStateQueryOptions({
          chainId: hemi.id,
          hemiClient,
        }),
      )
      if (systemState.paused) {
        throw new Error('Rewards claiming is paused')
      }

      if (!address) {
        throw new Error('No account connected')
      }

      const transactions = sortClaimsByValue({
        claims: positions
          .flatMap(position =>
            position.transactions.map(transaction => ({
              ...transaction,
              tokenId: position.tokenId,
            })),
          )
          .filter(
            transaction =>
              !completedSteps.some(
                step =>
                  step.tokenId === transaction.tokenId &&
                  step.fromEpoch === transaction.fromEpoch &&
                  step.toEpoch === transaction.toEpoch,
              ),
          ),
        hemiTokenAddress: hemiTokenMap[hemi.id],
        prices,
        // HEMI is listed first so it is priced before the reward tokens load
        tokens: [hemiToken, ...rewardTokens],
      }).map(({ rewards: _rewards, ...transaction }) => transaction)

      let steps: CollectAllRewardsStep[] = [...completedSteps, ...transactions]

      const updateStep = function (
        index: number,
        step: Partial<CollectAllRewardsStep>,
      ) {
        steps = steps.map((current, position) =>
          position === completedSteps.length + index
            ? { ...current, ...step }
            : current,
        )
        updateCollectRewardsDashboardOperation({ steps })
      }

      updateCollectRewardsDashboardOperation({
        rewards,
        status: undefined,
        steps,
      })

      await ensureConnectedTo(hemi.id).catch(function (error) {
        updateCollectRewardsDashboardOperation({
          status: CollectAllRewardsDashboardStatus.COLLECT_TX_FAILED,
        })
        throw error
      })

      setDrawerQueryString('claimingRewards')

      // Sequential on purpose: every window is a signature, and a wallet asked for
      // several at once queues them in an order the drawer cannot follow.
      // eslint-disable-next-line no-restricted-syntax -- wallet signatures must be requested sequentially
      for (const [index, transaction] of transactions.entries()) {
        let failed = false

        const { emitter, promise } = claimFrom({
          account: address,
          fromEpoch: transaction.fromEpoch,
          toEpoch: transaction.toEpoch,
          tokenId: transaction.tokenId,
          // The window is narrow enough for one call to settle every reward token, and
          // `claimFrom` refuses to sign when the simulation disagrees.
          tokenStart: BigInt(0),
          walletClient: hemiWalletClient!,
        })

        emitter.on('pre-claim-from', function () {
          setDrawerQueryString('claimingRewards')
        })

        emitter.on('user-signed-claim-from', function (transactionHash) {
          track?.('hemi stake - signed collect rewards')
          setDrawerQueryString('claimingRewards')
          updateStep(index, {
            status: CollectAllRewardsDashboardStatus.COLLECT_TX_PENDING,
            transactionHash,
          })
          updateCollectRewardsDashboardOperation({
            status: CollectAllRewardsDashboardStatus.COLLECT_TX_PENDING,
            transactionHash,
          })
        })

        emitter.on('user-signing-claim-from-error', function () {
          track?.('hemi stake - signing collect rewards error')
          setDrawerQueryString('claimingRewards')
          failed = true
          updateStep(index, {
            status: CollectAllRewardsDashboardStatus.COLLECT_TX_FAILED,
          })
        })

        emitter.on('claim-from-failed', function () {
          failed = true
          updateStep(index, {
            status: CollectAllRewardsDashboardStatus.COLLECT_TX_FAILED,
          })
        })

        emitter.on('claim-from-failed-validation', function () {
          failed = true
          updateStep(index, {
            status: CollectAllRewardsDashboardStatus.COLLECT_TX_FAILED,
          })
        })

        emitter.on('claim-from-transaction-succeeded', function (receipt) {
          track?.('hemi stake - collect rewards transaction succeeded')
          updateNativeBalanceAfterFees(receipt)
          updateStep(index, {
            status: CollectAllRewardsDashboardStatus.COLLECT_TX_CONFIRMED,
            transactionHash: receipt.transactionHash,
          })
          updateCollectRewardsDashboardOperation({
            transactionHash: receipt.transactionHash,
          })
          markWindowAsClaimed(transaction)
        })

        emitter.on('claim-from-transaction-reverted', function (receipt) {
          track?.('hemi stake - collect rewards transaction reverted')
          // Although the transaction was reverted, the gas was paid
          updateNativeBalanceAfterFees(receipt)
          failed = true
          updateStep(index, {
            status: CollectAllRewardsDashboardStatus.COLLECT_TX_FAILED,
            transactionHash: receipt.transactionHash,
          })
        })

        emitter.on('unexpected-error', function () {
          track?.('hemi stake - unexpected error')
          failed = true
          updateStep(index, {
            status: CollectAllRewardsDashboardStatus.COLLECT_TX_FAILED,
          })
        })

        on?.(emitter)

        await promise

        if (failed) {
          updateCollectRewardsDashboardOperation({
            status: CollectAllRewardsDashboardStatus.COLLECT_TX_FAILED,
          })
          return
        }
      }

      updateCollectRewardsDashboardOperation({
        status: CollectAllRewardsDashboardStatus.COLLECT_TX_CONFIRMED,
      })
    },
    mutationKey: collectRewardsMutationKey,
    onSettled() {
      // Invalidate in the background. Returning these would hold the mutation open and
      // leave the UI out of sync until every balance is re-read.
      tokenIds.forEach(tokenId =>
        queryClient.invalidateQueries({
          queryKey: getEpochClaimableRewardsQueryKeyPrefix({
            chainId: hemi.id,
            tokenId,
          }),
        }),
      )

      // The wallet ERC-20 balance of every collected reward token, so the balances shown
      // in the UI reflect the just-claimed amounts.
      if (address) {
        rewards.forEach(({ token }) =>
          queryClient.invalidateQueries({
            queryKey: getTokenBalanceQueryKey({
              account: address,
              chainId: hemi.id,
              tokenAddress: token,
            }),
          }),
        )
      }

      queryClient.invalidateQueries({ queryKey: nativeTokenBalanceQueryKey })
    },
  })
}
