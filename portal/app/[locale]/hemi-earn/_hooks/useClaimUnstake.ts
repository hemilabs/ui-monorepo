import { useEnsureConnectedTo } from '@hemilabs/react-hooks/useEnsureConnectedTo'
import { useNativeBalance } from '@hemilabs/react-hooks/useNativeBalance'
import { useUpdateNativeBalanceAfterReceipt } from '@hemilabs/react-hooks/useUpdateNativeBalanceAfterReceipt'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  type ClaimUnstakeEvents,
  hemiEarnAgentAddress as agentAddress,
} from '@vetro-protocol/hemi-earn'
import {
  claimUnstake,
  getUnstakeRequest,
} from '@vetro-protocol/hemi-earn/actions'
import { type EventEmitter } from 'events'
import { useUmami } from 'hooks/useUmami'
import { mainnet } from 'networks/mainnet'
import { getEvmL1PublicClient } from 'utils/chainClients'
import { isAddressEqual, zeroAddress } from 'viem'
import { useAccount, useWalletClient } from 'wagmi'

import { earnTransactionsKeyPrefix } from '../_fetchers/fetchEarnTransactions'
import { type EarnTransaction } from '../types'

import { useLocalEarnOperations } from './useLocalEarnOperations'

type UseClaimUnstake = {
  on?: (emitter: EventEmitter<ClaimUnstakeEvents>) => void
  transaction: EarnTransaction
}

export const useClaimUnstake = function ({ on, transaction }: UseClaimUnstake) {
  const { address } = useAccount()
  const ensureConnectedTo = useEnsureConnectedTo()
  const queryClient = useQueryClient()
  const { setSettlement } = useLocalEarnOperations()
  const { track } = useUmami()
  const { data: l1WalletClient } = useWalletClient({ chainId: mainnet.id })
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

      const unstakeRequest = await getUnstakeRequest(client, {
        address: agentAddress,
        requestId: id,
      })
      if (isAddressEqual(unstakeRequest.share, zeroAddress)) {
        return queryClient.invalidateQueries({
          queryKey: earnTransactionsKeyPrefix,
        })
      }

      await ensureConnectedTo(mainnet.id)

      const { emitter, promise } = claimUnstake(l1WalletClient!, {
        address: agentAddress,
        requestId: id,
      })

      const markFailed = function () {
        setSettlement(requestTxHash, { failed: true, kind: 'UNSTAKE' })
      }
      const fail = function () {
        track?.('hemi earn - claim from vault failed')
        markFailed()
      }

      emitter.on('user-signed-tx', function (txHash) {
        track?.('hemi earn - claim from vault started')
        setSettlement(requestTxHash, { failed: false, kind: 'UNSTAKE', txHash })
      })
      emitter.on('tx-transaction-succeeded', function (receipt) {
        track?.('hemi earn - claim from vault success')
        updateNativeBalanceAfterFees(receipt)
      })
      emitter.on('tx-transaction-reverted', async function (receipt) {
        updateNativeBalanceAfterFees(receipt)

        const current = await getUnstakeRequest(client, {
          address: agentAddress,
          requestId: id,
        }).catch(() => undefined)
        if (!current || !isAddressEqual(current.share, zeroAddress)) {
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
    },
  })
}
