import { hemiEarnRouterAddress } from '@vetro-protocol/hemi-earn'
import { encodeRequestDeposit } from '@vetro-protocol/hemi-earn/actions'
import { SparkleIcon } from 'components/icons/sparkleIcon'
import { Operation } from 'components/reviewOperation/operation'
import {
  ProgressStatus,
  type ProgressStatusType,
} from 'components/reviewOperation/progressStatus'
import { type StepPropsWithoutPosition } from 'components/reviewOperation/step'
import { TokenLogo } from 'components/tokenLogo'
import { useChain } from 'hooks/useChain'
import { useEstimateApproveErc20Fees } from 'hooks/useEstimateApproveErc20Fees'
import { useEstimateFees } from 'hooks/useEstimateFees'
import { useNeedsApproval } from 'hooks/useNeedsApproval'
import { useTranslations } from 'use-intl'
import { getApprovalAmount } from 'utils/approval'
import { getNativeToken } from 'utils/nativeToken'
import { parseTokenUnits } from 'utils/token'
import { type Hash, formatUnits } from 'viem'
import { useAccount, useEstimateGas } from 'wagmi'

import { OperatorNote } from '../../../../_components/operatorDisclosure'
import { RiskWarningBanner } from '../../../../_components/riskWarningBanner'
import {
  RemoteFailedBanner,
  RemoteFailedCta,
} from '../../../../_components/transactionsSection/transactionDrawer/remoteFailed'
import {
  AddTokenToWalletCta,
  SettleBanner,
  SettleCta,
} from '../../../../_components/transactionsSection/transactionDrawer/settleShared'
import { TransferDelayedBanner } from '../../../../_components/transferIncomplete'
import { applySlippage } from '../../../../_constants/slippage'
import { useEarnTransactionsQuery } from '../../../../_hooks/useEarnTransactionsQuery'
import { useLocalEarnOperations } from '../../../../_hooks/useLocalEarnOperations'
import { useRemoteFailedState } from '../../../../_hooks/useRemoteFailedState'
import { useVaultMetadata } from '../../../../_hooks/useVaultMetadata'
import { hashesMatch } from '../../../../_utils/hashes'
import {
  inTransitPostAction,
  isCrossingNetworks,
} from '../../../../_utils/inTransit'
import {
  enrichWithSettlement,
  findLocalSettlement,
} from '../../../../_utils/settlement'
import {
  getTerminalDeliveryTxHash,
  remoteFailedStepStatus,
  resolveStepExplorerChainId,
} from '../../../../_utils/settleUi'
import { completedSubheading } from '../../../../_utils/successCopy'
import {
  isLocalSettlementInFlight,
  isRecoverPath,
  isRemoteFailed,
  isRemoteFailedCancel,
  needsManualClaim,
  needsRecover,
} from '../../../../_utils/transactionPredicates'
import { type EarnTransaction } from '../../../../types'
import { useVaultForm } from '../../_context/vaultFormContext'
import { useDepositShares } from '../../_hooks/useDepositShares'
import { useQuoteDeposit } from '../../_hooks/useQuoteDeposit'
import { useSlippageBps } from '../../_hooks/useSlippage'
import { useVetroFee } from '../../_hooks/useVetroFee'
import { DepositStatus, type DepositStatusType } from '../../_types/operations'
import { createFeeEstimateStateOverride } from '../../_utils/feeEstimateStateOverride'
import {
  canRetryDeposit,
  resolveMayNeedApproval,
  showsReview,
  unsignedStepStatus,
} from '../../_utils/reviewState'
import { VetroFeeRow } from '../vetroFeeRow'

import { ConfirmDeposit } from './confirmDeposit'
import { InsufficientNativeFeeBanner } from './insufficientNativeFeeBanner'
import { ReviewIntro } from './reviewIntro'

type Props = {
  onClose: VoidFunction
}

function resolveGetSharesStatus({
  awaitingUserAction,
  hasSettlementTx,
  isComplete,
  isDepositConfirmed,
  isFailed,
  isRecover,
  settlementFailed,
}: {
  awaitingUserAction: boolean
  hasSettlementTx: boolean
  isComplete: boolean
  isDepositConfirmed: boolean
  isFailed: boolean
  isRecover: boolean
  settlementFailed: boolean
}): ProgressStatusType {
  if (isComplete) return ProgressStatus.COMPLETED
  if (isFailed || settlementFailed) return ProgressStatus.FAILED
  if (hasSettlementTx) return ProgressStatus.PROGRESS
  if (awaitingUserAction) return ProgressStatus.READY
  if (isRecover || isDepositConfirmed) return ProgressStatus.PROGRESS
  return ProgressStatus.NOT_READY
}

function getSharesStepMeta(
  subgraphRow: EarnTransaction | undefined,
  marker: { failed: boolean; txHash?: Hash } | undefined,
) {
  // A failed marker keeps the natural status (Retry shows); only a still-mining one drives PROGRESS.
  const settlementTxHash = marker && !marker.failed ? marker.txHash : undefined
  const settlementFailed = marker?.failed ?? false
  if (!subgraphRow) {
    return {
      awaitingUserAction: false,
      isComplete: false,
      isFailed: false,
      isRecover: false,
      settlementFailed,
      settlementTxHash,
    }
  }
  const isRecover = isRecoverPath(subgraphRow)
  return {
    awaitingUserAction:
      needsManualClaim(subgraphRow) || needsRecover(subgraphRow),
    isComplete: isRecover
      ? subgraphRow.status === 'RECOVERED'
      : subgraphRow.status === 'FINALIZED',
    // Remote (Agent) failure: subgraph marks FAILED while the Router stays PENDING — reflect it instead of spinning forever.
    isFailed: subgraphRow.status === 'FAILED',
    isRecover,
    settlementFailed,
    settlementTxHash,
  }
}

const resolveShareTokensStatus = ({
  depositStatus,
  meta,
  remoteFailedReady,
  row,
}: {
  depositStatus: DepositStatusType
  meta: ReturnType<typeof getSharesStepMeta>
  remoteFailedReady: boolean
  row: EarnTransaction | undefined
}) =>
  isRemoteFailed(row)
    ? remoteFailedStepStatus(remoteFailedReady, row?.settlement)
    : resolveGetSharesStatus({
        awaitingUserAction: meta.awaitingUserAction,
        hasSettlementTx: !!meta.settlementTxHash,
        isComplete: meta.isComplete,
        isDepositConfirmed:
          depositStatus === DepositStatus.DEPOSIT_TX_CONFIRMED,
        isFailed: meta.isFailed,
        isRecover: meta.isRecover,
        settlementFailed: meta.settlementFailed,
      })

export const ReviewDeposit = function ({ onClose }: Props) {
  const { approveExtraAmount, depositOperation, input, selectedAsset, vault } =
    useVaultForm()
  const slippageBps = useSlippageBps('deposit')
  const { localOperations } = useLocalEarnOperations()
  const t = useTranslations('hemi-earn.vault.drawer')
  const tSuccess = useTranslations('hemi-earn.vault')
  const chainId = selectedAsset.token.chainId
  const chain = useChain(chainId)
  const { address } = useAccount()
  const { data: vetroFee, isError: isVetroFeeError } = useVetroFee({
    asset: selectedAsset.address,
    operation: 'deposit',
    shareAddress: vault.shareAddress,
  })

  // Shared subscription with the layout watcher; lets the get-share-tokens step sync to the subgraph status.
  const { data: subgraphRows = [] } = useEarnTransactionsQuery()
  const subgraphRow = subgraphRows.find(
    r =>
      r.kind === 'DEPOSIT' &&
      hashesMatch(r.requestTxHash, depositOperation?.transactionHash),
  )

  const settlement = findLocalSettlement(
    localOperations,
    subgraphRow?.requestTxHash,
  )
  const settledRow = enrichWithSettlement(subgraphRow, settlement)
  const { show: remoteFailedReady } = useRemoteFailedState(settledRow)

  const depositStatus =
    depositOperation?.status ?? DepositStatus.APPROVAL_TX_COMPLETED
  const hasSigned = depositOperation !== undefined
  const vaultMetadata = useVaultMetadata(vault.stakingVault)

  const amount = parseTokenUnits(input, selectedAsset.token)

  const { isAllowanceError, isAllowanceLoading, needsApproval } =
    useNeedsApproval({
      address: selectedAsset.address,
      amount,
      chainId,
      spender: hemiEarnRouterAddress,
    })

  const mayNeedApproval = resolveMayNeedApproval({
    isAllowanceError,
    isAllowanceLoading,
    needsApproval,
  })

  const { fees: approvalGasFees, isError: isApprovalGasFeesError } =
    useEstimateApproveErc20Fees({
      amount: getApprovalAmount(amount, approveExtraAmount),
      enabled: mayNeedApproval,
      spender: hemiEarnRouterAddress,
      token: selectedAsset.token,
    })

  const { data: quote } = useQuoteDeposit({
    amount,
    asset: selectedAsset.address,
    shareAddress: vault.shareAddress,
  })

  const { data: shares } = useDepositShares({
    amount,
    asset: selectedAsset.address,
    shareAddress: vault.shareAddress,
  })

  const sharesOutMin = shares ? applySlippage(shares, slippageBps) : BigInt(0)

  const { data: depositGasUnits, isError: isDepositGasUnitsError } =
    useEstimateGas({
      chainId,
      data:
        address && quote
          ? encodeRequestDeposit({
              amount,
              asset: selectedAsset.address,
              callbackFee: quote.callbackFee,
              operator: address,
              receiver: address,
              sharesOutMin,
            })
          : undefined,
      query: { enabled: !!address && amount > BigInt(0) && !!quote },
      stateOverride: createFeeEstimateStateOverride({
        needsApproval: mayNeedApproval,
        owner: address,
        spender: hemiEarnRouterAddress,
        token: selectedAsset.token,
      }),
      to: hemiEarnRouterAddress,
      value: quote?.nativeFee,
    })

  const { fees: depositGasFees, isError: isDepositGasFeesError } =
    useEstimateFees({
      chainId,
      gasUnits: depositGasUnits,
      isGasUnitsError: isDepositGasUnitsError,
    })

  const nativeDecimals = chain?.nativeCurrency.decimals ?? 18
  const layerZeroFee = quote?.nativeFee ?? BigInt(0)

  const getStepFees = ({
    fee,
    isError,
    show,
  }: {
    fee: bigint
    isError: boolean
    show: boolean
  }): StepPropsWithoutPosition['fees'] =>
    show
      ? {
          amount: formatUnits(fee, nativeDecimals),
          isError,
          token: getNativeToken(chainId),
        }
      : undefined

  const addApprovalStep = function () {
    const statusMap: Partial<Record<DepositStatusType, ProgressStatusType>> = {
      [DepositStatus.APPROVAL_TX_FAILED]: ProgressStatus.FAILED,
      [DepositStatus.APPROVAL_TX_PENDING]: ProgressStatus.PROGRESS,
    }

    return {
      description: (
        <div className="flex items-center gap-x-2">
          <TokenLogo size="small" token={selectedAsset.token} />
          <span className="text-sm font-normal">
            {t('approving', { symbol: selectedAsset.token.symbol })}
          </span>
        </div>
      ),
      explorerChainId: chainId,
      fees: getStepFees({
        fee: approvalGasFees,
        isError: isApprovalGasFeesError,
        show: mayNeedApproval,
      }),
      status:
        statusMap[depositStatus] ??
        (depositOperation?.approvalTxHash === undefined
          ? ProgressStatus.READY
          : ProgressStatus.COMPLETED),
      txHash: depositOperation?.approvalTxHash,
    }
  }

  const addDepositStep = function () {
    const statusMap: Record<DepositStatusType, ProgressStatusType> = {
      [DepositStatus.APPROVAL_TX_PENDING]: ProgressStatus.NOT_READY,
      [DepositStatus.APPROVAL_TX_FAILED]: ProgressStatus.NOT_READY,
      [DepositStatus.APPROVAL_TX_COMPLETED]: ProgressStatus.READY,
      [DepositStatus.DEPOSIT_TX_PENDING]: ProgressStatus.PROGRESS,
      [DepositStatus.DEPOSIT_TX_FAILED]: ProgressStatus.FAILED,
      [DepositStatus.DEPOSIT_TX_CONFIRMED]: ProgressStatus.COMPLETED,
    }

    const showFees = [
      DepositStatus.APPROVAL_TX_COMPLETED,
      DepositStatus.DEPOSIT_TX_PENDING,
      DepositStatus.DEPOSIT_TX_FAILED,
    ].includes(depositStatus)

    // Roll the LayerZero fee into the deposit gas line — it's msg.value on the same requestDeposit tx, not a separate signature.
    const depositLineTotal = depositGasFees + layerZeroFee

    const status = hasSigned
      ? (statusMap[depositStatus] ?? ProgressStatus.NOT_READY)
      : unsignedStepStatus(mayNeedApproval)
    return {
      description: (
        <div className="flex items-center gap-x-2">
          <TokenLogo size="small" token={selectedAsset.token} />
          <span>
            {t('deposit-token', { symbol: selectedAsset.token.symbol })}
          </span>
        </div>
      ),
      explorerChainId: chainId,
      fees: getStepFees({
        fee: depositLineTotal,
        isError: isDepositGasFeesError,
        show: showFees,
      }),
      status,
      txHash: depositOperation?.transactionHash,
    }
  }

  const shareTokensMeta = getSharesStepMeta(subgraphRow, settlement)
  const shareTokensStatus = resolveShareTokensStatus({
    depositStatus,
    meta: shareTokensMeta,
    remoteFailedReady,
    row: settledRow,
  })
  const isCrossing = isCrossingNetworks({
    isRemoteFail: isRemoteFailed(settledRow),
    isSettlingLocally: isLocalSettlementInFlight(settledRow),
    isStepInProgress: shareTokensStatus === ProgressStatus.PROGRESS,
  })

  const addGetShareTokensStep = function () {
    const terminalHash = getTerminalDeliveryTxHash(subgraphRow)
    const { isComplete, isRecover, settlementTxHash } = shareTokensMeta
    const deliveryHash = settlementTxHash ?? terminalHash
    // A signed remote-failed cancel returns the funds, so it labels the step like the recover path.
    const isReturningFunds = isRecover || isRemoteFailedCancel(settledRow)

    return {
      // Recover path returns the asset (labeled with the asset token); "Funds returned" only at RECOVERED.
      description: isReturningFunds ? (
        <div className="flex items-center gap-x-2">
          <TokenLogo size="small" token={selectedAsset.token} />
          <span>{t(isComplete ? 'funds-returned' : 'funds-to-recover')}</span>
        </div>
      ) : (
        <div className="flex items-center gap-x-2">
          <SparkleIcon className="text-orange-600" />
          <span>{t('get-share-tokens')}</span>
        </div>
      ),
      explorerChainId: resolveStepExplorerChainId({
        fallbackChainId: chainId,
        settlement,
        txHash: deliveryHash,
      }),
      postAction: inTransitPostAction({
        duration: vaultMetadata?.typicalDuration,
        isCrossing,
        t,
      }),
      status: shareTokensStatus,
      txHash: deliveryHash,
    }
  }

  const isRetryable = canRetryDeposit(depositStatus)

  const getAboveCallToAction = () => (
    <>
      {isRetryable && <RiskWarningBanner />}
      <InsufficientNativeFeeBanner
        chainId={chainId}
        failureReason={depositOperation?.failureReason}
        nativeFee={quote?.nativeFee}
      />
      <SettleBanner transaction={settledRow} />
      <RemoteFailedBanner transaction={settledRow} />
      <TransferDelayedBanner
        isCrossing={isCrossing}
        stakingVault={vault.stakingVault}
        transaction={settledRow}
      />
    </>
  )

  const isAboutToSign = showsReview({ canRetry: isRetryable, hasSigned })

  const getAboveAmount = () =>
    isAboutToSign ? (
      <ReviewIntro
        operation="deposit"
        shareAddress={vault.shareAddress}
        vaultMetadata={vaultMetadata}
        vaultName={vault.shareToken.symbol}
      />
    ) : null

  const getBelowAmount = () =>
    isAboutToSign ? (
      <VetroFeeRow
        feeScheduleUrl={vaultMetadata?.feeScheduleUrl}
        isError={isVetroFeeError}
        label={tSuccess('form.vetro-deposit-fee')}
        percentage={vetroFee}
      />
    ) : null

  const getSubheading = () =>
    isAboutToSign
      ? undefined
      : completedSubheading({
          fallback: t('deposit.subheading'),
          isCompleted: settledRow?.status === 'FINALIZED',
          kind: 'DEPOSIT',
          operator: vaultMetadata?.operator,
          t: tSuccess,
          vaultName: vault.shareToken.symbol,
        })

  const getCallToAction = function () {
    if (isAboutToSign) {
      return <ConfirmDeposit />
    }
    if (settledRow && isRemoteFailed(settledRow)) {
      return <RemoteFailedCta transaction={settledRow} />
    }
    // Auto-claim off: the user signs the claim once the Agent delivers shares back (FULFILLED).
    if (settledRow && needsManualClaim(settledRow)) {
      return (
        <SettleCta
          asset={selectedAsset}
          operation="CLAIM"
          transaction={settledRow}
          vault={vault}
        />
      )
    }
    // Cancelled: the original asset is back on the Router; the user signs recover to pull it to their wallet.
    if (settledRow && needsRecover(settledRow)) {
      return (
        <SettleCta
          asset={selectedAsset}
          operation="RECOVER"
          transaction={settledRow}
          vault={vault}
        />
      )
    }
    // Only offer "Add token" at FINALIZED — earlier the wallet has no balance, and some wallets gate metadata reads on a non-zero balance.
    if (subgraphRow?.status === 'FINALIZED') {
      return <AddTokenToWalletCta token={vault.shareToken} />
    }
    return null
  }

  const getSteps = function () {
    const steps: StepPropsWithoutPosition[] = []
    if (mayNeedApproval || depositOperation?.approvalTxHash) {
      steps.push(addApprovalStep())
    }
    steps.push(addDepositStep())
    steps.push(addGetShareTokensStep())
    return steps
  }

  return (
    <Operation
      aboveAmount={getAboveAmount()}
      aboveCallToAction={getAboveCallToAction()}
      amount={depositOperation?.amountIn ?? amount.toString()}
      belowAmount={getBelowAmount()}
      belowSubheading={<OperatorNote />}
      callToAction={getCallToAction()}
      heading={t('deposit.heading')}
      onClose={onClose}
      steps={getSteps()}
      subheading={getSubheading()}
      token={selectedAsset.token}
    />
  )
}
