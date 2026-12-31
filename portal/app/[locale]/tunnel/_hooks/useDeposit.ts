import { useEnsureConnectedTo } from '@hemilabs/react-hooks/useEnsureConnectedTo'
import { useNativeBalance } from '@hemilabs/react-hooks/useNativeBalance'
import { useUpdateNativeBalanceAfterReceipt } from '@hemilabs/react-hooks/useUpdateNativeBalanceAfterReceipt'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { TransactionsInProgressContext } from 'context/transactionsInProgressContext'
import { EventEmitter } from 'events'
import {
  type DepositErc20Events,
  depositErc20,
  depositEth,
} from 'hemi-tunnel-actions'
import { getTokenBalanceQueryKey } from 'hooks/useBalance'
import { useTunnelHistory } from 'hooks/useTunnelHistory'
import { useUmami } from 'hooks/useUmami'
import { useContext } from 'react'
import { NativeTokenSpecialAddressOnL2 } from 'tokenList/nativeTokens'
import { type EvmToken } from 'types/token'
import {
  EvmDepositOperation,
  EvmDepositStatus,
  MessageDirection,
} from 'types/tunnel'
import { buildAllowanceQueryKey } from 'utils/allowanceQueryKey'
import { getApprovalAmount } from 'utils/approval'
import { findChainById, getL1StandardBridgeAddress } from 'utils/chain'
import { getEvmL1PublicClient } from 'utils/chainClients'
import { isNativeAddress } from 'utils/nativeToken'
import { parseTokenUnits } from 'utils/token'
import { type Address, type Chain, zeroAddress } from 'viem'
import { useAccount, useWalletClient } from 'wagmi'

import { useTunnelOperation } from './useTunnelOperation'

type UseDeposit = {
  extendedErc20Approval?: boolean | undefined
  fromInput: string
  fromToken: EvmToken
  on?: (emitter: EventEmitter<DepositErc20Events>) => void
  to: Address | undefined
  toToken: EvmToken
}

export const useDeposit = function ({
  extendedErc20Approval,
  fromInput,
  fromToken,
  on,
  to,
  toToken,
}: UseDeposit) {
  const amount = parseTokenUnits(fromInput, fromToken)

  const { address } = useAccount()
  const ensureConnectedTo = useEnsureConnectedTo()
  const { addTransaction, clearTransactionsInMemory, updateTransaction } =
    useContext(TransactionsInProgressContext)
  const { queryKey: nativeTokenBalanceQueryKey } = useNativeBalance(
    fromToken.chainId,
  )
  const l1StandardBridgeAddress = getL1StandardBridgeAddress(fromToken.chainId)
  const queryClient = useQueryClient()
  const erc20BalanceQueryKey = getTokenBalanceQueryKey({
    account: address,
    chainId: fromToken.chainId,
    tokenAddress: fromToken.address,
  })

  const { addDepositToTunnelHistory, updateDeposit } = useTunnelHistory()
  const { txHash: currentTxHash, updateTxHash } = useTunnelOperation()
  const { track } = useUmami()
  const updateNativeBalanceAfterFees = useUpdateNativeBalanceAfterReceipt(
    fromToken.chainId,
  )
  const { data: l1WalletClient } = useWalletClient({
    chainId: fromToken.chainId,
  })

  const depositingNative = isNativeAddress(fromToken.address)

  const allowanceQueryKey = buildAllowanceQueryKey({
    chainId: fromToken.chainId,
    owner: address,
    spender: depositingNative ? undefined : l1StandardBridgeAddress,
    tokenAddress: fromToken.address,
  })

  return useMutation({
    mutationFn: async function runDeposit() {
      if (!address) {
        throw new Error('No account connected')
      }
      if (!to) {
        throw new Error('No receiving address')
      }

      await ensureConnectedTo(fromToken.chainId)

      track?.('evm - dep started')

      const { emitter, promise } = depositingNative
        ? depositEth({
            account: address,
            amount,
            // here both chains are always EVM
            l1Chain: findChainById(fromToken.chainId) as Chain,
            l1PublicClient: getEvmL1PublicClient(fromToken.chainId),
            l1WalletClient: l1WalletClient!,
            l2Chain: findChainById(toToken.chainId) as Chain,
            to,
          })
        : depositErc20({
            account: address,
            amount,
            approvalAmount: getApprovalAmount(amount, !!extendedErc20Approval),
            l1Chain: findChainById(fromToken.chainId) as Chain,
            l1PublicClient: getEvmL1PublicClient(fromToken.chainId),
            // @ts-expect-error string is Address
            l1TokenAddress: fromToken.address,
            l1WalletClient: l1WalletClient!,
            l2Chain: findChainById(toToken.chainId) as Chain,
            // @ts-expect-error string is Address
            l2TokenAddress: toToken.address,
            to,
          })

      let deposit: EvmDepositOperation | undefined

      const getDeposit = () => ({
        amount: amount.toString(),
        direction: MessageDirection.L1_TO_L2,
        from: address,
        l1ChainId: fromToken.chainId,
        l1Token: depositingNative ? zeroAddress : fromToken.address,
        l2ChainId: toToken.chainId,
        l2Token: depositingNative
          ? NativeTokenSpecialAddressOnL2
          : toToken.address,
        to,
      })

      emitter.on('user-signed-approve', function (approvalTxHash) {
        deposit = {
          ...getDeposit(),
          approvalTxHash,
          status: EvmDepositStatus.APPROVAL_TX_PENDING,
          transactionHash: approvalTxHash,
        }
        // save the Approval Transaction hash to the list of transactions in progress
        // so the drawer can be shown until we get our deposit TX hash
        addTransaction(deposit)
        // and now, add that hash to the url. It will be used until the Deposit hash is generated
        updateTxHash(approvalTxHash, { history: 'push' })
      })
      emitter.on('approve-transaction-reverted', function (receipt) {
        updateTransaction(deposit!.transactionHash, {
          status: EvmDepositStatus.APPROVAL_TX_FAILED,
        })
        updateNativeBalanceAfterFees(receipt)
      })
      emitter.on('approve-transaction-succeeded', function (receipt) {
        updateTransaction(deposit!.transactionHash, {
          status: EvmDepositStatus.APPROVAL_TX_COMPLETED,
        })
        updateNativeBalanceAfterFees(receipt)
        queryClient.invalidateQueries({ queryKey: allowanceQueryKey })
      })
      emitter.on('user-signed-deposit', function (transactionHash) {
        const updates = {
          status: EvmDepositStatus.DEPOSIT_TX_PENDING,
          transactionHash,
        }
        if (deposit) {
          Object.assign(deposit, updates)
        } else {
          deposit = {
            ...getDeposit(),
            ...updates,
          }
        }
        addDepositToTunnelHistory({ address, deposit })
        // add hash to query string. If a hash was in place before, it should be replaced.
        updateTxHash(transactionHash, {
          history: currentTxHash ? 'replace' : 'push',
        })
        // Clear, if any, the approval txs in memory
        clearTransactionsInMemory()
      })
      emitter.on('deposit-transaction-succeeded', function (receipt) {
        const { blockNumber } = receipt
        // timestamp will be loaded by background workers
        updateDeposit({
          address,
          deposit: deposit!,
          updates: {
            blockNumber: Number(blockNumber),
            status: EvmDepositStatus.DEPOSIT_TX_CONFIRMED,
          },
        })
        track?.('evm - dep success')
        // update balances, they will be revalidated on background.
        // We update the native token considering the gas spent, and the token deposited
        if (depositingNative) {
          // deposited + fees
          updateNativeBalanceAfterFees(receipt, amount)
        } else {
          // fees
          updateNativeBalanceAfterFees(receipt)
          // deposited
          queryClient.setQueryData(
            erc20BalanceQueryKey,
            (old: bigint) => old - amount,
          )
        }
      })
      emitter.on('deposit-transaction-reverted', function (receipt) {
        updateDeposit({
          address,
          deposit: deposit!,
          updates: { status: EvmDepositStatus.DEPOSIT_TX_FAILED },
        })

        track?.('evm - dep failed')
        // Although the transaction was reverted, the gas was paid.
        updateNativeBalanceAfterFees(receipt)
      })

      on?.(emitter)

      return promise
    },
    onSettled() {
      // Do not return the promises here. Doing so will delay the resolution of
      // the mutation, which will cause the UI to be out of sync until balances are re-validated.
      // Query invalidation here must work as fire and forget, as, after all, it runs in the background!
      if (!depositingNative) {
        queryClient.invalidateQueries({
          queryKey: erc20BalanceQueryKey,
        })
        queryClient.invalidateQueries({ queryKey: allowanceQueryKey })
      }
      // gas was paid in the L1 chain, so we need to invalidate the balance
      queryClient.invalidateQueries({
        queryKey: nativeTokenBalanceQueryKey,
      })
    },
  })
}
