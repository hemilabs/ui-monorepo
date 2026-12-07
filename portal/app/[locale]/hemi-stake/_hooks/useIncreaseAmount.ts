import { useEnsureConnectedTo } from '@hemilabs/react-hooks/useEnsureConnectedTo'
import { useNativeBalance } from '@hemilabs/react-hooks/useNativeBalance'
import { useUpdateNativeBalanceAfterReceipt } from '@hemilabs/react-hooks/useUpdateNativeBalanceAfterReceipt'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { featureFlags } from 'app/featureFlags'
import { EventEmitter } from 'events'
import { getTokenBalanceQueryKey } from 'hooks/useBalance'
import { useHemiWalletClient } from 'hooks/useHemiClient'
import { useUmami } from 'hooks/useUmami'
import {
  StakingDashboardStatus,
  type StakingDashboardToken,
} from 'types/stakingDashboard'
import { buildAllowanceQueryKey } from 'utils/allowanceQueryKey'
import { parseTokenUnits } from 'utils/token'
import { getVeHemiContractAddress, IncreaseAmountEvents } from 've-hemi-actions'
import { increaseAmount } from 've-hemi-actions/actions'
import { useAccount } from 'wagmi'

import { useStakingDashboard } from '../_context/stakingDashboardContext'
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

type UseIncreaseAmount = {
  input: string
  on?: (
    emitter: EventEmitter<IncreaseAmountEvents>,
    operation: BoundStakingDashboardOperation,
  ) => void
  token: StakingDashboardToken
  tokenId: bigint
}

export const useIncreaseAmount = function ({
  input,
  on,
  token,
  tokenId,
}: UseIncreaseAmount) {
  const { bindStakingDashboardOperation } = useStakingDashboard()
  const { track } = useUmami()
  const { address } = useAccount()
  const ensureConnectedTo = useEnsureConnectedTo()
  const veHemiAddress = getVeHemiContractAddress(token.chainId)
  const queryClient = useQueryClient()
  const hemiBalanceQueryKey = getTokenBalanceQueryKey({
    account: address,
    chainId: token.chainId,
    tokenAddress: token.address,
  })

  const amount = parseTokenUnits(input, token)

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

  const allowanceQueryKey = buildAllowanceQueryKey({
    chainId: token.chainId,
    owner: address,
    spender: veHemiAddress,
    tokenAddress: token.address,
  })

  const mutation = useMutation({
    mutationFn: async function runIncreaseAmount(
      operation: BoundStakingDashboardOperation,
    ) {
      await ensureConnectedTo(token.chainId)

      if (!address) {
        throw new Error('No account connected')
      }

      const { emitter, promise } = increaseAmount({
        account: address,
        additionalAmount: amount,
        approvalAdditionalAmount: amount,
        autoRelockSupported: featureFlags.enableHemiStakeAutoRelock,
        tokenId,
        walletClient: hemiWalletClient!,
      })

      emitter.on('user-signed-approve', function (approvalTxHash) {
        operation.update({
          approvalTxHash,
          status: StakingDashboardStatus.APPROVAL_TX_PENDING,
          transactionHash: undefined,
        })
      })

      emitter.on('user-signing-approve-error', function () {
        operation.update({
          status: StakingDashboardStatus.APPROVAL_TX_FAILED,
        })
      })

      emitter.on('approve-transaction-reverted', function (receipt) {
        operation.update({
          status: StakingDashboardStatus.APPROVAL_TX_FAILED,
        })

        updateNativeBalanceAfterFees(receipt)

        track?.('hemi stake - approve increase amount reverted')
      })
      emitter.on('approve-transaction-succeeded', function (receipt) {
        operation.update({
          status: StakingDashboardStatus.APPROVAL_TX_COMPLETED,
        })

        updateNativeBalanceAfterFees(receipt)
        queryClient.invalidateQueries({ queryKey: allowanceQueryKey })
      })
      emitter.on('user-signed-increase-amount', function (transactionHash) {
        operation.update({
          stakingPosition: { amount, tokenId },
          status: StakingDashboardStatus.STAKE_TX_PENDING,
          transactionHash,
        })

        track?.('hemi stake - signed increase amount')
      })
      emitter.on('user-signing-increase-amount-error', function () {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_FAILED,
        })

        track?.('hemi stake - signing increase amount error')
      })
      emitter.on('increase-amount-transaction-succeeded', function (receipt) {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_CONFIRMED,
        })

        queryClient.setQueryData(
          stakingPositionQueryKey,
          updatePosition({
            tokenId,
            update: position => ({
              ...position,
              amount: position.amount + amount,
            }),
          }),
        )

        // fees
        updateNativeBalanceAfterFees(receipt)
        // HEMI balance
        queryClient.setQueryData(
          hemiBalanceQueryKey,
          (old: bigint) => old - amount,
        )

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

        track?.('hemi stake - increase amount success')
      })
      emitter.on('increase-amount-transaction-reverted', function (receipt) {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_FAILED,
        })

        // Although the transaction was reverted, the gas was paid.
        updateNativeBalanceAfterFees(receipt)

        track?.('hemi stake - increase amount transaction reverted')
      })

      emitter.on('increase-amount-failed-validation', function () {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_FAILED,
        })

        track?.('hemi stake - increase amount failed validation')
      })
      emitter.on('approve-failed', function () {
        operation.update({
          status: StakingDashboardStatus.APPROVAL_TX_FAILED,
        })

        track?.('hemi stake - approve increase amount failed')
      })
      emitter.on('increase-amount-failed', function () {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_FAILED,
        })

        track?.('hemi stake - increase amount failed')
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
    onSettled() {
      // Do not return the promises here. Doing so will delay the resolution of
      // the mutation, which will cause the UI to be out of sync until balances are re-validated.
      // Query invalidation here must work as fire and forget, as, after all, it runs in the background!
      queryClient.invalidateQueries({
        queryKey: hemiBalanceQueryKey,
      })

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
