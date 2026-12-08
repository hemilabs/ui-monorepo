import { useEnsureConnectedTo } from '@hemilabs/react-hooks/useEnsureConnectedTo'
import { useNativeBalance } from '@hemilabs/react-hooks/useNativeBalance'
import { useUpdateNativeBalanceAfterReceipt } from '@hemilabs/react-hooks/useUpdateNativeBalanceAfterReceipt'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  type CancelRequestEvents,
  hemiEarnAgentAddress as agentAddress,
  type RetryRequestEvents,
} from '@vetro-protocol/hemi-earn'
import {
  cancelRequest,
  getFailedRequest,
  retryRequest,
} from '@vetro-protocol/hemi-earn/actions'
import { type EventEmitter } from 'events'
import { useUmami } from 'hooks/useUmami'
import { mainnet } from 'networks/mainnet'
import { getEvmL1PublicClient } from 'utils/chainClients'
import { isAddressEqual, zeroAddress } from 'viem'
import { useAccount, useWalletClient } from 'wagmi'

import { earnTransactionsKeyPrefix } from '../_fetchers/fetchEarnTransactions'
import { type EarnSettlement, type EarnTransaction } from '../types'

import { getFailedRequestQueryKey } from './useFailedRequest'
import { useLocalEarnOperations } from './useLocalEarnOperations'

type RemoteFailedKind = Extract<
  EarnSettlement['kind'],
  'RETRY' | 'CANCEL_REQUEST'
>

type UseRemoteFailedAction = {
  action: typeof retryRequest
  kind: RemoteFailedKind
  on?: (emitter: EventEmitter<RetryRequestEvents>) => void
  transaction: EarnTransaction
}

const analyticsEventsByKind = {
  CANCEL_REQUEST: {
    failed: 'hemi earn - return shares failed',
    started: 'hemi earn - return shares started',
    success: 'hemi earn - return shares success',
  },
  RETRY: {
    failed: 'hemi earn - retry failed',
    started: 'hemi earn - retry started',
    success: 'hemi earn - retry success',
  },
} as const

const useRemoteFailedAction = function ({
  action,
  kind,
  on,
  transaction,
}: UseRemoteFailedAction) {
  const { address } = useAccount()
  const ensureConnectedTo = useEnsureConnectedTo()
  const queryClient = useQueryClient()
  const { setSettlement } = useLocalEarnOperations()
  const { track } = useUmami()
  const { data: l1WalletClient } = useWalletClient({
    chainId: mainnet.id,
  })
  const updateNativeBalanceAfterFees = useUpdateNativeBalanceAfterReceipt(
    mainnet.id,
  )
  const { queryKey: nativeTokenBalanceQueryKey } = useNativeBalance(mainnet.id)

  const { requestId, requestTxHash } = transaction

  return useMutation({
    async mutationFn() {
      if (!address) {
        throw new Error('No account connected')
      }

      const client = getEvmL1PublicClient(mainnet.id)
      const id = BigInt(requestId)

      const failedRequest = await getFailedRequest(client, {
        address: agentAddress,
        requestId: id,
      })
      // Entry already gone — a keeper retried/cancelled first; nothing to sign, just refresh.
      if (isAddressEqual(failedRequest.tokenIn, zeroAddress)) {
        return queryClient.invalidateQueries({
          queryKey: earnTransactionsKeyPrefix,
        })
      }

      await ensureConnectedTo(mainnet.id)

      const { emitter, promise } = action(l1WalletClient!, {
        address: agentAddress,
        requestId: id,
      })

      const markFailed = function () {
        setSettlement(requestTxHash, { failed: true, kind })
      }
      const fail = function () {
        track?.(analyticsEventsByKind[kind].failed)
        markFailed()
      }

      emitter.on('user-signed-tx', function (txHash) {
        track?.(analyticsEventsByKind[kind].started)
        setSettlement(requestTxHash, { failed: false, kind, txHash })
      })
      emitter.on('tx-transaction-succeeded', function (receipt) {
        track?.(analyticsEventsByKind[kind].success)
        updateNativeBalanceAfterFees(receipt)
      })
      emitter.on('tx-transaction-reverted', async function (receipt) {
        updateNativeBalanceAfterFees(receipt)

        const current = await getFailedRequest(client, {
          address: agentAddress,
          requestId: id,
        }).catch(() => undefined)
        // Benign revert: the entry is gone, so someone else resolved it — don't flag failed.
        if (!current || !isAddressEqual(current.tokenIn, zeroAddress)) {
          fail()
        }
      })
      emitter.on('tx-failed', fail)
      emitter.on('tx-failed-validation', fail)
      emitter.on('quote-failed', fail)
      emitter.on('user-signing-tx-error', markFailed)
      emitter.on('unexpected-error', fail)

      on?.(emitter)

      return promise
    },
    onSettled() {
      queryClient.invalidateQueries({ queryKey: earnTransactionsKeyPrefix })
      queryClient.invalidateQueries({ queryKey: nativeTokenBalanceQueryKey })
      queryClient.invalidateQueries({
        queryKey: getFailedRequestQueryKey(address, requestId),
      })
    },
  })
}

export const useRetryRequest = ({
  on,
  transaction,
}: {
  on?: (emitter: EventEmitter<RetryRequestEvents>) => void
  transaction: EarnTransaction
}) =>
  useRemoteFailedAction({
    action: retryRequest,
    kind: 'RETRY',
    on,
    transaction,
  })

export const useCancelRequest = ({
  on,
  transaction,
}: {
  on?: (emitter: EventEmitter<CancelRequestEvents>) => void
  transaction: EarnTransaction
}) =>
  useRemoteFailedAction({
    action: cancelRequest,
    kind: 'CANCEL_REQUEST',
    on,
    transaction,
  })
