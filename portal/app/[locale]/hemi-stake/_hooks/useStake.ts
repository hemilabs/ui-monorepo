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
  StakingDashboardToken,
  StakingPosition,
} from 'types/stakingDashboard'
import { buildAllowanceQueryKey } from 'utils/allowanceQueryKey'
import { parseTokenUnits } from 'utils/token'
import {
  CreateLockEvents,
  getLockEvent,
  getVeHemiContractAddress,
} from 've-hemi-actions'
import { createLock } from 've-hemi-actions/actions'
import { useAccount } from 'wagmi'

import { useStakingDashboard } from '../_context/stakingDashboardContext'
import { daysToSeconds } from '../_utils/lockCreationTimes'
import { getLockEnd } from '../_utils/lockEpochs'
import { prependPosition } from '../_utils/positionsCache'

import { useDrawerStakingQueryString } from './useDrawerStakingQueryString'
import { getPositionsVotingPowerSumQueryKeyPrefix } from './usePositionsVotingPowerSum'
import { invalidateRewardsForecastInputs } from './useRewardsForecastInputs'
import { type BoundStakingDashboardOperation } from './useStakingDashboardState'
import { getStakingPositionsQueryKey } from './useStakingPositions'
import { getTotalVotingPowerQueryKey } from './useTotalVotingPower'

type UseStake = {
  autoRelock: boolean
  input: string
  lockupDays: number
  on?: (
    emitter: EventEmitter<CreateLockEvents>,
    operation: BoundStakingDashboardOperation,
  ) => void
  token: StakingDashboardToken
}

export const useStake = function ({
  autoRelock,
  input,
  lockupDays,
  on,
  token,
}: UseStake) {
  const { bindStakingDashboardOperation } = useStakingDashboard()
  const amount = parseTokenUnits(input, token)
  const withAutoRelock = featureFlags.enableHemiStakeAutoRelock && autoRelock

  const { setDrawerQueryString } = useDrawerStakingQueryString()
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

  const { queryKey: nativeTokenBalanceQueryKey } = useNativeBalance(
    token.chainId,
  )

  const updateNativeBalanceAfterFees = useUpdateNativeBalanceAfterReceipt(
    token.chainId,
  )

  const stakingPositionQueryKey = getStakingPositionsQueryKey({
    address,
    chainId: token.chainId,
  })

  const { hemiWalletClient } = useHemiWalletClient()

  const allowanceQueryKey = buildAllowanceQueryKey({
    chainId: token.chainId,
    owner: address,
    spender: veHemiAddress,
    tokenAddress: token.address,
  })

  const mutation = useMutation({
    mutationFn: async function runCreateLock(
      operation: BoundStakingDashboardOperation,
    ) {
      const reopenStakingDrawer = function () {
        if (operation.isCurrent()) {
          setDrawerQueryString('staking')
        }
      }

      if (!address) {
        throw new Error('No account connected')
      }

      await ensureConnectedTo(token.chainId)

      const { emitter, promise } = createLock({
        account: address,
        amount,
        approvalAmount: amount,
        autoRelock: withAutoRelock,
        lockDurationInSeconds: daysToSeconds(lockupDays),
        walletClient: hemiWalletClient!,
      })

      emitter.on('user-signed-approve', function (approvalTxHash) {
        operation.update({
          approvalTxHash,
          status: StakingDashboardStatus.APPROVAL_TX_PENDING,
          transactionHash: undefined,
        })
        reopenStakingDrawer()
      })
      emitter.on('approve-transaction-reverted', function (receipt) {
        operation.update({
          status: StakingDashboardStatus.APPROVAL_TX_FAILED,
        })
        reopenStakingDrawer()

        updateNativeBalanceAfterFees(receipt)

        track?.('hemi stake - approve reverted')
      })
      emitter.on('user-signing-approve-error', function () {
        operation.update({
          status: StakingDashboardStatus.APPROVAL_TX_FAILED,
        })
        reopenStakingDrawer()

        track?.('hemi stake - signing approve error')
      })
      emitter.on('approve-failed', function () {
        operation.update({
          status: StakingDashboardStatus.APPROVAL_TX_FAILED,
        })
        reopenStakingDrawer()

        track?.('hemi stake - approve failed')
      })
      emitter.on('approve-transaction-succeeded', function (receipt) {
        operation.update({
          status: StakingDashboardStatus.APPROVAL_TX_COMPLETED,
        })

        updateNativeBalanceAfterFees(receipt)
        queryClient.invalidateQueries({ queryKey: allowanceQueryKey })
      })
      emitter.on('user-signed-lock-creation', function (transactionHash) {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_PENDING,
          transactionHash,
        })
        reopenStakingDrawer()

        track?.('hemi stake - signed lock creation')
      })
      emitter.on('user-signing-lock-creation-error', function () {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_FAILED,
        })
        reopenStakingDrawer()

        track?.('hemi stake - signing lock creation error')
      })
      emitter.on('lock-creation-failed-validation', function () {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_FAILED,
        })
        reopenStakingDrawer()

        track?.('hemi stake - lock creation failed validation')
      })
      emitter.on('lock-creation-failed', function () {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_FAILED,
        })
        reopenStakingDrawer()

        track?.('hemi stake - lock creation failed')
      })
      emitter.on('lock-creation-transaction-succeeded', function (receipt) {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_CONFIRMED,
        })

        const { blockNumber, transactionHash } = receipt
        const lockEvent = getLockEvent(receipt)
        if (!lockEvent) {
          throw new Error('No lock event found in transaction receipt')
        }
        const { lockDuration, tokenId, ts } = lockEvent

        const newPosition: StakingPosition = {
          amount,
          autoRelock: withAutoRelock,
          blockNumber,
          blockTimestamp: ts,
          effectiveLockEnd: BigInt(
            getLockEnd({
              lockTime: Number(lockDuration),
              timestamp: Number(ts),
            }),
          ),
          forfeitable: false,
          id: tokenId.toString(),
          lockTime: lockDuration,
          owner: address,
          pastOwners: [],
          status: 'active',
          timestamp: ts,
          tokenId,
          transactionHash,
          transferable: true,
        }

        const addNewPosition = () =>
          queryClient.setQueryData(
            stakingPositionQueryKey,
            prependPosition(newPosition),
          )
        const refetchAndAddNewPosition = async function () {
          await queryClient.invalidateQueries({
            queryKey: stakingPositionQueryKey,
          })
          addNewPosition()
        }
        if (queryClient.getQueryData(stakingPositionQueryKey)) {
          addNewPosition()
        } else {
          refetchAndAddNewPosition()
        }

        // fees
        updateNativeBalanceAfterFees(receipt)
        // staked
        queryClient.setQueryData(
          hemiBalanceQueryKey,
          (old: bigint | undefined) =>
            old === undefined ? undefined : old - amount,
        )

        invalidateRewardsForecastInputs(queryClient, token.chainId)

        track?.('hemi stake - lock creation success')
      })
      emitter.on('lock-creation-transaction-reverted', function (receipt) {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_FAILED,
        })
        reopenStakingDrawer()

        // Although the transaction was reverted, the gas was paid.
        updateNativeBalanceAfterFees(receipt)

        track?.('hemi stake - lock creation reverted')
      })
      emitter.on('unexpected-error', function () {
        operation.update({
          status: StakingDashboardStatus.STAKE_TX_FAILED,
        })
        reopenStakingDrawer()

        track?.('hemi stake - unexpected error')
      })

      on?.(emitter, operation)

      return promise
    },
    onSettled() {
      // Do not return the promises here. Doing so will delay the resolution of
      // the mutation, which will cause the UI to be out of sync until balances are re-validated.
      // Query invalidation here must work as fire and forget, as, after all, it runs in the background!
      queryClient.invalidateQueries({
        queryKey: hemiBalanceQueryKey,
      })

      queryClient.invalidateQueries({ queryKey: allowanceQueryKey })

      queryClient.invalidateQueries({
        queryKey: nativeTokenBalanceQueryKey,
      })

      if (address) {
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
    mutate: (options?: Parameters<typeof mutation.mutate>[1]) =>
      mutation.mutate(bindStakingDashboardOperation(), options),
  }
}
