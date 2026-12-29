import { useEnsureConnectedTo } from '@hemilabs/react-hooks/useEnsureConnectedTo'
import { useNativeBalance } from '@hemilabs/react-hooks/useNativeBalance'
import { useUpdateNativeBalanceAfterReceipt } from '@hemilabs/react-hooks/useUpdateNativeBalanceAfterReceipt'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import EventEmitter from 'events'
import { type FinalizeEvents, finalizeWithdrawal } from 'hemi-tunnel-actions'
import { getTokenBalanceQueryKey } from 'hooks/useBalance'
import { useHemiClient } from 'hooks/useHemiClient'
import { useTunnelHistory } from 'hooks/useTunnelHistory'
import { useUmami } from 'hooks/useUmami'
import { MessageStatus, ToEvmWithdrawOperation } from 'types/tunnel'
import { isNativeAddress } from 'utils/nativeToken'
import { type Address, isAddressEqual } from 'viem'
import { useAccount, useWalletClient } from 'wagmi'

export const useClaimTransaction = function ({
  on,
  withdrawal,
}: {
  on?: (emitter: EventEmitter<FinalizeEvents>) => void
  withdrawal: ToEvmWithdrawOperation
}) {
  const { address: account } = useAccount()
  const ensureConnectedTo = useEnsureConnectedTo()
  const hemiClient = useHemiClient()
  const { queryKey: nativeTokenBalanceQueryKey } = useNativeBalance(
    withdrawal.l1ChainId,
  )
  const queryClient = useQueryClient()
  const erc20BalanceQueryKey = getTokenBalanceQueryKey({
    account,
    chainId: withdrawal.l1ChainId,
    tokenAddress: withdrawal.l1Token,
  })
  const { updateWithdrawal } = useTunnelHistory()
  const { track } = useUmami()
  const updateNativeBalanceAfterFees = useUpdateNativeBalanceAfterReceipt(
    withdrawal.l1ChainId,
  )

  const { data: l1WalletClient } = useWalletClient({
    chainId: withdrawal.l1ChainId,
  })

  const claimingNativeToken = isNativeAddress(withdrawal.l1Token)

  return useMutation({
    mutationFn: async function claim() {
      if (!account) {
        throw new Error('Not Connected')
      }

      await ensureConnectedTo(withdrawal.l1ChainId)

      // clear any previous transaction hash, which may come from failed attempts
      updateWithdrawal({
        address: account,
        updates: { claimTxHash: undefined },
        withdrawal,
      })

      const { emitter, promise } = finalizeWithdrawal({
        account,
        l1WalletClient: l1WalletClient!,
        l2PublicClient: hemiClient,
        withdrawalTransactionHash: withdrawal.transactionHash,
      })

      emitter.on('pre-finalize', () => track?.('evm - claim started'))
      emitter.on('user-signed-finalize', claimTxHash =>
        updateWithdrawal({
          address: account,
          updates: { claimTxHash },
          withdrawal,
        }),
      )
      emitter.on('finalize-transaction-succeeded', function (receipt) {
        updateWithdrawal({
          address: account,
          updates: { status: MessageStatus.RELAYED },
          withdrawal,
        })

        const creditedToAccount = isAddressEqual(
          withdrawal.to as Address,
          account,
        )

        if (claimingNativeToken && creditedToAccount) {
          // Use negative, because the balance would be reduced by fees, but incremented by <amount>
          // TODO revert the "-1"
          updateNativeBalanceAfterFees(receipt, -BigInt(withdrawal.amount))
        } else {
          // update native token due to fees
          updateNativeBalanceAfterFees(receipt)
        }

        if (!claimingNativeToken && creditedToAccount) {
          // the erc20 balance amount gets credited
          queryClient.setQueryData(
            erc20BalanceQueryKey,
            (old: bigint) => old + BigInt(withdrawal.amount),
          )
        }

        track?.('evm - claim success')
      })
      emitter.on('finalize-transaction-reverted', function () {
        track?.('evm - claim failed')
      })

      on?.(emitter)

      return promise
    },
    onSettled() {
      queryClient.invalidateQueries({ queryKey: nativeTokenBalanceQueryKey })
      if (!claimingNativeToken) {
        queryClient.invalidateQueries({ queryKey: erc20BalanceQueryKey })
      }
    },
  })
}
