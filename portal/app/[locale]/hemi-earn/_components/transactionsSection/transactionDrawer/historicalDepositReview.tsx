import { hemiEarnRouterAddress } from '@vetro-protocol/hemi-earn'
import { SparkleIcon } from 'components/icons/sparkleIcon'
import { Operation } from 'components/reviewOperation/operation'
import {
  ProgressStatus,
  type ProgressStatusType,
} from 'components/reviewOperation/progressStatus'
import { type StepPropsWithoutPosition } from 'components/reviewOperation/step'
import { TokenLogo } from 'components/tokenLogo'
import { hemi } from 'hemi-viem'
import { useNeedsApproval } from 'hooks/useNeedsApproval'
import { type ReactNode } from 'react'
import { type EvmToken } from 'types/token'
import { useTranslations } from 'use-intl'
import { type Hash } from 'viem'

import { defaultDepositSlippage } from '../../../_constants/slippage'
import { useRemoteFailedState } from '../../../_hooks/useRemoteFailedState'
import { useVaultMetadata } from '../../../_hooks/useVaultMetadata'
import {
  inTransitPostAction,
  isCrossingNetworks,
} from '../../../_utils/inTransit'
import {
  getTerminalDeliveryTxHash,
  remoteFailedStepStatus,
  resolveStepExplorerChainId,
} from '../../../_utils/settleUi'
import { completedSubheading } from '../../../_utils/successCopy'
import {
  canRetryRow,
  isLocalEarnTransactionRow,
  isLocalSettlementInFlight,
  isRecoverPath,
  isRemoteFailed,
  isRemoteFailedCancel,
  needsManualClaim,
  needsRecover,
} from '../../../_utils/transactionPredicates'
import {
  type EarnTransaction,
  type EarnTransactionStatusType,
  type EarnVault,
} from '../../../types'
import { OperatorNote } from '../../operatorDisclosure'
import { RiskWarningBanner } from '../../riskWarningBanner'
import { TransferDelayedBanner } from '../../transferIncomplete'

import { RemoteFailedBanner } from './remoteFailed'
import { SettleBanner } from './settleShared'
import { RetrySlippageTooltip } from './slippageTooltip'

type Props = {
  callToAction?: ReactNode
  onClose: VoidFunction
  token: EvmToken
  transaction: EarnTransaction
  vault: EarnVault
}

type Translator = ReturnType<
  typeof useTranslations<'hemi-earn.transactions.drawer'>
>

type StepStates = {
  deposit: ProgressStatusType
  waitingForShares: ProgressStatusType
}

const stepStatesByStatus: Record<EarnTransactionStatusType, StepStates> = {
  CANCELLED: {
    // Request landed (deposit done); the cancel/return shows in the terminal step, not a failed deposit.
    deposit: ProgressStatus.COMPLETED,
    waitingForShares: ProgressStatus.NOT_READY,
  },
  FAILED: {
    deposit: ProgressStatus.FAILED,
    waitingForShares: ProgressStatus.NOT_READY,
  },
  FINALIZED: {
    deposit: ProgressStatus.COMPLETED,
    waitingForShares: ProgressStatus.COMPLETED,
  },
  FULFILLED: {
    deposit: ProgressStatus.COMPLETED,
    waitingForShares: ProgressStatus.PROGRESS,
  },
  PENDING: {
    deposit: ProgressStatus.COMPLETED,
    waitingForShares: ProgressStatus.PROGRESS,
  },
  RECOVERED: {
    deposit: ProgressStatus.COMPLETED,
    waitingForShares: ProgressStatus.COMPLETED,
  },
  TX_PENDING: {
    deposit: ProgressStatus.PROGRESS,
    waitingForShares: ProgressStatus.NOT_READY,
  },
}

// FAILED splits by source: local = Hemi tx reverted (deposit FAILED); subgraph =
// Agent failed after a good Hemi tx (failure in the cross-chain step).
const resolveStepStates = (tx: EarnTransaction) =>
  tx.status === 'FAILED' && !isLocalEarnTransactionRow(tx)
    ? {
        deposit: ProgressStatus.COMPLETED,
        waitingForShares: ProgressStatus.FAILED,
      }
    : stepStatesByStatus[tx.status]

function buildDepositStep(tx: EarnTransaction, token: EvmToken, t: Translator) {
  const status = resolveStepStates(tx).deposit
  return {
    description: (
      <div className="flex items-center gap-x-2">
        <TokenLogo size="small" token={token} />
        <span>{t('step.deposit-token', { symbol: token.symbol })}</span>
      </div>
    ),
    explorerChainId: hemi.id,
    status,
    txHash: tx.requestTxHash,
  }
}

function resolveTerminalStatus(
  tx: EarnTransaction,
  baseStatus: ProgressStatusType,
  settlementTxHash: Hash | undefined,
) {
  const natural = isRecoverPath(tx)
    ? tx.status === 'RECOVERED'
      ? ProgressStatus.COMPLETED
      : ProgressStatus.PROGRESS
    : baseStatus
  if (natural === ProgressStatus.COMPLETED) return ProgressStatus.COMPLETED
  if (tx.settlement?.failed) return ProgressStatus.FAILED
  if (settlementTxHash) return ProgressStatus.PROGRESS
  if (needsManualClaim(tx) || needsRecover(tx)) return ProgressStatus.READY
  return natural
}

// Recover path returns the asset, so its terminal step is labeled with the asset token.
function buildTerminalStep({
  baseStatus,
  remoteFailedReady,
  settlementTxHash,
  t,
  token,
  tx,
}: {
  baseStatus: ProgressStatusType
  remoteFailedReady: boolean
  settlementTxHash: Hash | undefined
  t: Translator
  token: EvmToken
  tx: EarnTransaction
}) {
  const status = isRemoteFailed(tx)
    ? remoteFailedStepStatus(remoteFailedReady, tx.settlement)
    : resolveTerminalStatus(tx, baseStatus, settlementTxHash)
  const txHash = settlementTxHash ?? getTerminalDeliveryTxHash(tx)
  const explorerChainId = resolveStepExplorerChainId({
    fallbackChainId: hemi.id,
    settlement: tx.settlement,
    txHash,
  })
  if (isRecoverPath(tx) || isRemoteFailedCancel(tx)) {
    // "Funds returned" only once RECOVERED; CANCELLED / a signed remote-failed cancel awaits the recover.
    const recoverLabel =
      tx.status === 'RECOVERED'
        ? 'step.funds-returned'
        : 'step.funds-to-recover'
    return {
      description: (
        <div className="flex items-center gap-x-2">
          <TokenLogo size="small" token={token} />
          <span>{t(recoverLabel)}</span>
        </div>
      ),
      explorerChainId,
      status,
      txHash,
    } satisfies StepPropsWithoutPosition
  }
  return {
    description: (
      <div className="flex items-center gap-x-2">
        <SparkleIcon className="text-orange-600" />
        <span>{t('step.get-share-tokens')}</span>
      </div>
    ),
    explorerChainId,
    status,
    txHash,
  } satisfies StepPropsWithoutPosition
}

const buildApprovalStep = (
  approvalTxHash: NonNullable<EarnTransaction['approvalTxHash']>,
  token: EvmToken,
  t: Translator,
) => ({
  description: (
    <div className="flex items-center gap-x-2">
      <TokenLogo size="small" token={token} />
      <span>{t('step.approve-token', { symbol: token.symbol })}</span>
    </div>
  ),
  explorerChainId: hemi.id,
  status: ProgressStatus.COMPLETED,
  txHash: approvalTxHash,
})

export const HistoricalDepositReview = function ({
  callToAction,
  onClose,
  token,
  transaction,
  vault,
}: Props) {
  const t = useTranslations('hemi-earn.transactions.drawer')

  const { needsApproval } = useNeedsApproval({
    address: transaction.asset,
    amount: BigInt(transaction.amountIn),
    chainId: token.chainId,
    spender: hemiEarnRouterAddress,
  })

  const { show: remoteFailedReady } = useRemoteFailedState(transaction)
  const tVault = useTranslations('hemi-earn.vault.drawer')
  const tSuccess = useTranslations('hemi-earn.vault')
  const vaultMetadata = useVaultMetadata(vault.stakingVault)

  const { waitingForShares } = resolveStepStates(transaction)
  // Only a still-mining settlement drives PROGRESS; a failed one keeps the natural (FAILED) status + Retry CTA.
  const { settlement } = transaction
  const settlementTxHash =
    settlement && !settlement.failed ? settlement.txHash : undefined

  const steps: StepPropsWithoutPosition[] = []
  // Re-approve only makes sense for local FAILED (Hemi tx reverted).
  if (
    transaction.status === 'FAILED' &&
    isLocalEarnTransactionRow(transaction) &&
    needsApproval
  ) {
    steps.push({
      description: (
        <div className="flex items-center gap-x-2">
          <TokenLogo size="small" token={token} />
          <span>{t('step.approval-needed')}</span>
        </div>
      ),
      status: ProgressStatus.NOT_READY,
    })
  }
  // Only local-mirror entries carry approvalTxHash; rows from another browser skip this step (the indexer can't link it).
  if (transaction.approvalTxHash) {
    steps.push(buildApprovalStep(transaction.approvalTxHash, token, t))
  }
  steps.push(buildDepositStep(transaction, token, t))
  const terminalStep = buildTerminalStep({
    baseStatus: waitingForShares,
    remoteFailedReady,
    settlementTxHash,
    t,
    token,
    tx: transaction,
  })
  const isCrossing = isCrossingNetworks({
    isRemoteFail: isRemoteFailed(transaction),
    isSettlingLocally: isLocalSettlementInFlight(transaction),
    isStepInProgress: terminalStep.status === ProgressStatus.PROGRESS,
  })
  steps.push({
    ...terminalStep,
    postAction: inTransitPostAction({
      duration: vaultMetadata?.typicalDuration,
      isCrossing,
      t: tVault,
    }),
  })

  return (
    <Operation
      aboveCallToAction={
        <>
          {canRetryRow(transaction) && <RiskWarningBanner />}
          <SettleBanner transaction={transaction} />
          <RemoteFailedBanner transaction={transaction} />
          <TransferDelayedBanner
            isCrossing={isCrossing}
            stakingVault={vault.stakingVault}
            transaction={transaction}
          />
        </>
      }
      amount={transaction.amountIn}
      belowSubheading={<OperatorNote />}
      callToAction={callToAction}
      endAdornment={
        <RetrySlippageTooltip
          fallback={defaultDepositSlippage}
          transaction={transaction}
        />
      }
      heading={t('deposit-heading')}
      onClose={onClose}
      steps={steps}
      subheading={completedSubheading({
        fallback: t('deposit-subheading'),
        isCompleted: transaction.status === 'FINALIZED',
        kind: 'DEPOSIT',
        operator: vaultMetadata?.operator,
        t: tSuccess,
        vaultName: vault.shareToken.symbol,
      })}
      token={token}
    />
  )
}
