import { useEnsureConnectedTo } from '@hemilabs/react-hooks/useEnsureConnectedTo'
import { useNativeBalance } from '@hemilabs/react-hooks/useNativeBalance'
import { useUpdateNativeBalanceAfterReceipt } from '@hemilabs/react-hooks/useUpdateNativeBalanceAfterReceipt'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { featureFlags } from 'app/featureFlags'
import { EventEmitter } from 'events'
import { useHemiWalletClient } from 'hooks/useHemiClient'
import { useUmami } from 'hooks/useUmami'
import {
  StakingDashboardStatus,
  StakingDashboardToken,
} from 'types/stakingDashboard'
import { unixNowTimestamp } from 'utils/time'
import { IncreaseUnlockTimeEvents, snapToEpoch } from 've-hemi-actions'
import { increaseUnlockTime } from 've-hemi-actions/actions'
import { useAccount } from 'wagmi'

import { useStakingDashboard } from '../_context/stakingDashboardContext'
import { daysToSeconds } from '../_utils/lockCreationTimes'
import { updatePosition } from '../_utils/positionsCache'

import { getDelegatedAwayQueryKeyPrefix } from './useDelegatedAway'
import { getPositionDelegationDetailsQueryKey } from './usePositionDelegationDetails'
import {
  getPositionOperationMutationKey,
  isOperatingPosition,
} from './usePositionOperation'
import { getPositionsVotingPowerSumQueryKeyPrefix } from './usePositionsVotingPowerSum'
import { invalidateRewardsForecastInputs } from './useRewardsForecastInputs'
import { type BoundStakingDashboardOperation } from './useStakingDashboardState'
import { getStakingPositionsQueryKey } from './useStakingPositions'
import { getTotalVotingPowerQueryKey } from './useTotalVotingPower'

type UseIncreaseUnlockTime = {
  lockupDays: number
  on?: (
    emitter: EventEmitter<IncreaseUnlockTimeEvents>,
    operation: BoundStakingDashboardOperation,
  ) => void
  token: StakingDashboardToken
  tokenId: bigint
}

export const useIncreaseUnlockTime = function ({
  lockupDays,
  on,
  token,
  tokenId,
}: UseIncreaseUnlockTime) {
  const { bindStakingDashboardOperation } = useStakingDashboard()
  const { track } = useUmami()
  const { address } = useAccount()
  const queryClient = useQueryClient()
  const ensureConnectedTo = useEnsureConnectedTo()

  const stakingPositionQueryKey = getStakingPositionsQueryKey({
    address,
    chainId: token.chainId,
  })

  const { queryKey: nativeTokenBalanceQueryKey } = useNativeBalance(
    token.chainId,
  )

  const updateNativeBalanceAfterFees = useUpdateNativeBalanceAfterReceipt(
    token.chainId,
  )

  const { hemiWalletClient } = useHemiWalletClient()

  const mutation = useMutation({
    mutationFn: async function runIncreaseUnlockTime(
      operation: BoundStakingDashboardOperation,
    ) {
      await ensureConnectedTo(token.chainId)

      if (!address) {
        throw new Error('No account connected')
      }
      const { emitter, promise } = increaseUnlockTime({
        account: address,
        autoRelockSupported: featureFlags.enableHemiStakeAutoRelock,
        lockDurationInSeconds: daysToSeconds(lockupDays),
        tokenId,
        walletClient: hemiWalletClient!,
      })

      emitter.on(
        'user-signed-increase-unlock-time',
        function (transactionHash) {
          operation.update({
            stakingPosition: { tokenId },
            status: StakingDashboardStatus.STAKE_TX_PENDING,
            transactionHash,
          })

          track?.('hemi stake - signed increase unlock time')
        },
      )
      emitter.on('increase-unlock-time-failed-validation', function () {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_FAILED,
        })

        track?.('hemi stake - increase unlock time failed validation')
      })
      emitter.on('user-signing-increase-unlock-time-error', function () {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_FAILED,
        })

        track?.('hemi stake - signing increase unlock time error')
      })
      emitter.on('increase-unlock-time-failed', function () {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_FAILED,
        })

        track?.('hemi stake - increase unlock time failed')
      })
      emitter.on(
        'increase-unlock-time-transaction-succeeded',
        function (receipt) {
          operation.update({
            status: StakingDashboardStatus.STAKE_TX_CONFIRMED,
          })

          queryClient.setQueryData(
            stakingPositionQueryKey,
            updatePosition({
              tokenId,
              update(position) {
                // Calculate new unlock time (current time + chosen duration, rounded)
                const rawUnlockTime =
                  unixNowTimestamp() + daysToSeconds(BigInt(lockupDays))
                const newUnlockTime = BigInt(snapToEpoch(Number(rawUnlockTime)))

                // New lockTime is duration from original start to new end
                const newLockTime = newUnlockTime - BigInt(position.timestamp)

                return {
                  ...position,
                  effectiveLockEnd: newUnlockTime,
                  lockTime: newLockTime,
                }
              },
            }),
          )

          // fees
          updateNativeBalanceAfterFees(receipt)

          // Voting power (guard: address can be undefined if wallet disconnected before callback)
          if (address) {
            queryClient.invalidateQueries({
              queryKey: getPositionDelegationDetailsQueryKey({
                chainId: token.chainId,
                ownerAddress: address,
                tokenId,
              }),
            })
            queryClient.invalidateQueries({
              queryKey: getTotalVotingPowerQueryKey({
                address,
                chainId: token.chainId,
              }),
            })
            queryClient.invalidateQueries({
              queryKey: getPositionsVotingPowerSumQueryKeyPrefix({
                chainId: token.chainId,
                ownerAddress: address,
              }),
            })
            queryClient.invalidateQueries({
              queryKey: getDelegatedAwayQueryKeyPrefix({
                chainId: token.chainId,
                ownerAddress: address,
              }),
            })
          }

          invalidateRewardsForecastInputs(queryClient, token.chainId)

          track?.('hemi stake - increase unlock time success')
        },
      )
      emitter.on(
        'increase-unlock-time-transaction-reverted',
        function (receipt) {
          operation.update({
            status: StakingDashboardStatus.STAKE_TX_FAILED,
          })

          // Although the transaction was reverted, the gas was paid.
          updateNativeBalanceAfterFees(receipt)

          track?.('hemi stake - increase unlock time reverted')
        },
      )
      emitter.on('unexpected-error', function () {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_FAILED,
        })

        track?.('hemi stake - unexpected error')
      })

      on?.(emitter, operation)

      return promise
    },
    mutationKey: getPositionOperationMutationKey({
      chainId: token.chainId,
      tokenId,
    }),
    onSettled() {
      if (featureFlags.enableHemiStakeAutoRelock) {
        queryClient.invalidateQueries({ queryKey: stakingPositionQueryKey })
      }

      // Do not return the promises here. Doing so will delay the resolution of
      // the mutation, which will cause the UI to be out of sync until balances are re-validated.
      // Query invalidation here must work as fire and forget, as, after all, it runs in the background!

      queryClient.invalidateQueries({
        queryKey: nativeTokenBalanceQueryKey,
      })
    },
  })

  return {
    ...mutation,
    mutate(options?: Parameters<typeof mutation.mutate>[1]) {
      if (
        isOperatingPosition(queryClient, { chainId: token.chainId, tokenId })
      ) {
        return false
      }
      mutation.mutate(bindStakingDashboardOperation(), options)
      return true
    },
  }
}
