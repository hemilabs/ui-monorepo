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
  type StakingDashboardToken,
} from 'types/stakingDashboard'
import { AutoRelockEvents } from 've-hemi-actions'
import { toggleAutoRelock } from 've-hemi-actions/actions'
import { useAccount } from 'wagmi'

import { useStakingDashboard } from '../_context/stakingDashboardContext'

import { getPositionDelegationDetailsQueryKey } from './usePositionDelegationDetails'
import {
  getPositionOperationMutationKey,
  isOperatingPosition,
} from './usePositionOperation'
import { getPositionsVotingPowerSumQueryKeyPrefix } from './usePositionsVotingPowerSum'
import { getPositionWeightQueryKeyPrefix } from './usePositionWeight'
import { type BoundStakingDashboardOperation } from './useStakingDashboardState'
import { getStakingPositionsQueryKey } from './useStakingPositions'
import { getTotalVotingPowerQueryKey } from './useTotalVotingPower'

type UseToggleAutoRelock = {
  enable: boolean
  on?: (
    emitter: EventEmitter<AutoRelockEvents>,
    operation: BoundStakingDashboardOperation,
  ) => void
  token: StakingDashboardToken
  tokenId: bigint
}

export const useToggleAutoRelock = function ({
  enable,
  on,
  token,
  tokenId,
}: UseToggleAutoRelock) {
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
    mutationFn: async function runToggleAutoRelock(
      operation: BoundStakingDashboardOperation,
    ) {
      if (!featureFlags.enableHemiStakeAutoRelock) {
        throw new Error('Auto-relock is not enabled')
      }

      await ensureConnectedTo(token.chainId)

      if (!address) {
        throw new Error('No account connected')
      }

      operation.update({
        status: StakingDashboardStatus.STAKE_TX_PENDING,
        transactionHash: undefined,
      })

      const { emitter, promise } = toggleAutoRelock({
        account: address,
        enable,
        tokenId,
        walletClient: hemiWalletClient!,
      })

      emitter.on('user-signed-auto-relock', function (transactionHash) {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_PENDING,
          transactionHash,
        })

        track?.('hemi stake - signed auto relock')
      })
      emitter.on('auto-relock-failed-validation', function () {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_FAILED,
        })

        track?.('hemi stake - auto relock failed validation')
      })
      emitter.on('user-signing-auto-relock-error', function () {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_FAILED,
        })

        track?.('hemi stake - signing auto relock error')
      })
      emitter.on('auto-relock-failed', function () {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_FAILED,
        })

        track?.('hemi stake - auto relock failed')
      })
      emitter.on('auto-relock-transaction-succeeded', function (receipt) {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_CONFIRMED,
        })

        updateNativeBalanceAfterFees(receipt)

        track?.('hemi stake - auto relock success')
      })
      emitter.on('auto-relock-transaction-reverted', function (receipt) {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_FAILED,
        })

        updateNativeBalanceAfterFees(receipt)

        track?.('hemi stake - auto relock reverted')
      })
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
    onError(_, operation) {
      operation.update({
        status: StakingDashboardStatus.STAKE_TX_FAILED,
      })
    },
    onSettled() {
      queryClient.invalidateQueries({ queryKey: stakingPositionQueryKey })
      queryClient.invalidateQueries({
        queryKey: nativeTokenBalanceQueryKey,
      })
      queryClient.invalidateQueries({
        queryKey: getPositionWeightQueryKeyPrefix({
          chainId: token.chainId,
          tokenId,
        }),
      })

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
      }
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
