import { useEnsureConnectedTo } from '@hemilabs/react-hooks/useEnsureConnectedTo'
import { useNativeBalance } from '@hemilabs/react-hooks/useNativeBalance'
import { useUpdateNativeBalanceAfterReceipt } from '@hemilabs/react-hooks/useUpdateNativeBalanceAfterReceipt'
import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import {
  type RequestDepositEvents,
  hemiEarnRouterAddress,
} from '@vetro-protocol/hemi-earn'
import { requestDeposit } from '@vetro-protocol/hemi-earn/actions'
import { EventEmitter } from 'events'
import { getTokenBalanceQueryKey } from 'hooks/useBalance'
import { useUmami } from 'hooks/useUmami'
import { mainnet } from 'networks/mainnet'
import { buildAllowanceQueryKey } from 'utils/allowanceQueryKey'
import { maxBigInt } from 'utils/bigint'
import { getEvmL1PublicClient } from 'utils/chainClients'
import { unixNowTimestamp } from 'utils/time'
import { parseTokenUnits } from 'utils/token'
import { type Address, type Hash } from 'viem'
import { useAccount, useConfig } from 'wagmi'
import { getWalletClient } from 'wagmi/actions'

import { earnTransactionsKeyPrefix } from '../../../_fetchers/fetchEarnTransactions'
import { getDepositCapQueryKey } from '../../../_hooks/useDepositCap'
import { useLocalEarnOperations } from '../../../_hooks/useLocalEarnOperations'
import { type EarnAsset, type EarnVault } from '../../../types'
import { getQuoteDepositQueryKey } from '../_fetchers/fetchQuoteDeposit'
import { type DepositOperation, DepositStatus } from '../_types/operations'
import {
  isInsufficientNativeFee,
  isRemoteMaxDepositExceeded,
} from '../_utils/failureReason'

type UseDeposit = {
  approvalAmount?: bigint
  callbackFee: bigint
  input: string
  on?: (emitter: EventEmitter<RequestDepositEvents>) => void
  // Retry callers pass the prior approval hash (allowance still on-chain, so no new
  // user-signed-approval); carried into the new entry so the drawer keeps the approval step.
  priorApprovalTxHash?: Hash
  selectedAsset: EarnAsset
  sharesOutMin: bigint
  // Recorded on the local entry so a retry can replay what this attempt used.
  slippage: number
  // Retry callers pass the FAILED attempt's initiateTxHash; once the new deposit is signed,
  // that exact entry is flagged settled so the old failure doesn't show beside the new attempt.
  supersedesInitiateTxHash?: Hash
  updateDepositOperation?: (payload?: DepositOperation) => void
  vault: EarnVault
}

const getDepositMutationKey = (shareAddress: Address) => [
  'hemi-earn-deposit',
  shareAddress,
]

export const useIsDepositing = (shareAddress: Address) =>
  useIsMutating({ mutationKey: getDepositMutationKey(shareAddress) }) > 0

export const useDeposit = function ({
  approvalAmount,
  callbackFee,
  input,
  on,
  priorApprovalTxHash,
  selectedAsset,
  sharesOutMin,
  slippage,
  supersedesInitiateTxHash,
  updateDepositOperation,
  vault,
}: UseDeposit) {
  const amount = parseTokenUnits(input, selectedAsset.token)
  const chainId = selectedAsset.token.chainId

  const { address } = useAccount()
  const config = useConfig()
  const ensureConnectedTo = useEnsureConnectedTo()
  const queryClient = useQueryClient()
  const { track } = useUmami()
  const { markSettledByInitiateTxHash, upsertLocalOperation } =
    useLocalEarnOperations()

  const tokenBalanceQueryKey = getTokenBalanceQueryKey({
    account: address,
    chainId,
    tokenAddress: selectedAsset.address,
  })

  const { queryKey: nativeTokenBalanceQueryKey } = useNativeBalance(chainId)

  const updateNativeBalanceAfterFees =
    useUpdateNativeBalanceAfterReceipt(chainId)

  const allowanceQueryKey = buildAllowanceQueryKey({
    chainId,
    owner: address,
    spender: hemiEarnRouterAddress,
    tokenAddress: selectedAsset.address,
  })

  return useMutation({
    async mutationFn() {
      if (!address) {
        throw new Error('No account connected')
      }

      await ensureConnectedTo(chainId)

      const walletClient = await getWalletClient(config, { chainId })

      // Local entries are created at two points: user-signed-approval (captures approvalTxHash,
      // which the indexer can't link) and user-signed-deposit (adds initiateTxHash, the merge dedupe key).
      const startedAt = Number(unixNowTimestamp())
      const baseLocalPayload = {
        account: address,
        amountIn: amount.toString(),
        asset: selectedAsset.address,
        chainId,
        kind: 'DEPOSIT' as const,
        operator: address,
        shareAddress: vault.shareAddress,
        slippage,
        startedAt,
      }

      // Approval hash for this attempt; seeded from priorApprovalTxHash for retries, overwritten if a fresh approval is signed.
      let observedApprovalTxHash: Hash | undefined = priorApprovalTxHash

      const { emitter, promise } = requestDeposit(walletClient, {
        amount,
        approvalAmount,
        asset: selectedAsset.address,
        callbackFee,
        ethereumClient: getEvmL1PublicClient(mainnet.id),
        operator: address,
        receiver: address,
        sharesOutMin,
      })

      emitter.on('user-signed-approval', function (approvalTxHash) {
        observedApprovalTxHash = approvalTxHash
        updateDepositOperation?.({
          amountIn: amount.toString(),
          approvalTxHash,
          status: DepositStatus.APPROVAL_TX_PENDING,
          transactionHash: undefined,
        })
        // Persist so the drawer can show the approval step across routes (the indexer never links it).
        upsertLocalOperation({
          ...baseLocalPayload,
          approvalTxHash,
          operation: {
            status: DepositStatus.APPROVAL_TX_PENDING,
          },
        })
      })

      emitter.on('approve-transaction-reverted', function (receipt) {
        track?.('hemi earn - deposit failed')
        updateDepositOperation?.({
          status: DepositStatus.APPROVAL_TX_FAILED,
        })
        updateNativeBalanceAfterFees(receipt)
      })

      emitter.on('approve-transaction-succeeded', function (receipt) {
        updateDepositOperation?.({
          status: DepositStatus.APPROVAL_TX_COMPLETED,
        })
        updateNativeBalanceAfterFees(receipt)
        queryClient.invalidateQueries({ queryKey: allowanceQueryKey })
      })

      emitter.on('user-signing-approval-error', function () {
        updateDepositOperation?.({
          status: DepositStatus.APPROVAL_TX_FAILED,
        })
      })

      emitter.on('user-signed-deposit', function (transactionHash) {
        track?.('hemi earn - deposit started')
        updateDepositOperation?.({
          amountIn: amount.toString(),
          status: DepositStatus.DEPOSIT_TX_PENDING,
          transactionHash,
        })
        upsertLocalOperation({
          ...baseLocalPayload,
          approvalTxHash: observedApprovalTxHash,
          initiateTxHash: transactionHash,
          operation: {
            status: DepositStatus.DEPOSIT_TX_PENDING,
            transactionHash,
          },
        })
        // Hide the prior FAILED entry — here, not on retry click, so it only disappears once the user actually signs.
        if (supersedesInitiateTxHash) {
          markSettledByInitiateTxHash(supersedesInitiateTxHash)
        }
      })

      emitter.on('deposit-transaction-succeeded', function (receipt) {
        track?.('hemi earn - deposit success')
        updateDepositOperation?.({
          status: DepositStatus.DEPOSIT_TX_CONFIRMED,
        })
        upsertLocalOperation({
          ...baseLocalPayload,
          initiateTxHash: receipt.transactionHash,
          operation: { status: DepositStatus.DEPOSIT_TX_CONFIRMED },
        })
        updateNativeBalanceAfterFees(receipt)

        // Decrement the wallet balance now — the Router pulled tokens in this tx. Vault TVL/position
        // wait for the cross-chain delivery (reconciled by useEarnTransactions at the terminal status).
        queryClient.setQueryData<bigint>(tokenBalanceQueryKey, old =>
          old === undefined ? old : maxBigInt(old - amount, BigInt(0)),
        )
      })

      emitter.on('deposit-transaction-reverted', function (receipt) {
        track?.('hemi earn - deposit failed')
        updateDepositOperation?.({
          status: DepositStatus.DEPOSIT_TX_FAILED,
        })
        upsertLocalOperation({
          ...baseLocalPayload,
          initiateTxHash: receipt.transactionHash,
          operation: { status: DepositStatus.DEPOSIT_TX_FAILED },
        })
        updateNativeBalanceAfterFees(receipt)
      })

      emitter.on('user-signing-deposit-error', function () {
        updateDepositOperation?.({
          status: DepositStatus.DEPOSIT_TX_FAILED,
        })
        // No initiateTxHash was produced, so there's no row to upsert.
      })

      emitter.on('deposit-failed-validation', function (reason) {
        track?.('hemi earn - deposit failed')
        if (isInsufficientNativeFee(reason)) {
          queryClient.invalidateQueries({
            queryKey: getQuoteDepositQueryKey({
              amount,
              asset: selectedAsset.address,
              shareAddress: vault.shareAddress,
            }),
          })
        }
        if (isRemoteMaxDepositExceeded(reason)) {
          queryClient.invalidateQueries({
            queryKey: getDepositCapQueryKey(selectedAsset.address),
          })
        }
        updateDepositOperation?.({
          failureReason: reason,
          status: DepositStatus.DEPOSIT_TX_FAILED,
        })
      })

      emitter.on('quote-failed', function () {
        track?.('hemi earn - deposit failed')
        updateDepositOperation?.({
          status: DepositStatus.DEPOSIT_TX_FAILED,
        })
      })

      emitter.on('deposit-failed', function () {
        track?.('hemi earn - deposit failed')
        updateDepositOperation?.({
          status: DepositStatus.DEPOSIT_TX_FAILED,
        })
        upsertLocalOperation({
          ...baseLocalPayload,
          operation: { status: DepositStatus.DEPOSIT_TX_FAILED },
        })
      })

      emitter.on('unexpected-error', function () {
        track?.('hemi earn - deposit failed')
        updateDepositOperation?.({
          status: DepositStatus.DEPOSIT_TX_FAILED,
        })
      })

      on?.(emitter)

      return promise
    },
    mutationKey: getDepositMutationKey(vault.shareAddress),
    onSettled() {
      // Only invalidate Hemi-side state here; the Vetro-side queries move later, when
      // useEarnTransactions sees the terminal status (cross-chain delivery hasn't happened yet).
      queryClient.invalidateQueries({ queryKey: tokenBalanceQueryKey })
      queryClient.invalidateQueries({ queryKey: allowanceQueryKey })
      queryClient.invalidateQueries({ queryKey: nativeTokenBalanceQueryKey })
      queryClient.invalidateQueries({ queryKey: earnTransactionsKeyPrefix })
    },
  })
}
