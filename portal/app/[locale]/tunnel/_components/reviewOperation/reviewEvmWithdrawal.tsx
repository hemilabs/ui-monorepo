import { ChainLabel } from 'components/reviewOperation/chainLabel'
import { Operation } from 'components/reviewOperation/operation'
import {
  ProgressStatus,
  type ProgressStatusType,
} from 'components/reviewOperation/progressStatus'
import { type StepPropsWithoutPosition } from 'components/reviewOperation/step'
import { useChain } from 'hooks/useChain'
import { useToken } from 'hooks/useToken'
import { ReactNode, useContext } from 'react'
import { EvmToken } from 'types/token'
import {
  MessageStatus,
  type MessageStatusType,
  type ToEvmWithdrawOperation,
} from 'types/tunnel'
import { useTranslations } from 'use-intl'
import { getNativeToken } from 'utils/nativeToken'
import { type Address, formatUnits } from 'viem'

import {
  ToEvmWithdrawalContext,
  ToEvmWithdrawalProvider,
  type ToEvmWithdrawOperationStatuses,
} from '../../_context/toEvmWithdrawalContext'
import { useEstimateFinalizeWithdrawalFees } from '../../_hooks/useEstimateFinalizeWithdrawalFees'
import { useEstimateProveWithdrawalFees } from '../../_hooks/useEstimateProveWithdrawalFees'
import { useEstimateWithdrawFees } from '../../_hooks/useEstimateWithdrawFees'
import { ClaimEvmWithdrawal } from '../claimEvmWithdrawal'
import {
  EvmWithdrawalWaitTimeToFinalize,
  EvmWithdrawalWaitTimeToProve,
} from '../evmWithdrawalWaitTime'
import { ProveWithdrawal } from '../proveEvmWithdrawal'
import { RetryEvmWithdrawal } from '../retryEvmWithdrawal'

const getCallToAction = function (withdrawal: ToEvmWithdrawOperation) {
  const map: Partial<Record<MessageStatusType, ReactNode>> = {
    [MessageStatus.FAILED_L1_TO_L2_MESSAGE]: (
      <RetryEvmWithdrawal withdrawal={withdrawal} />
    ),
    [MessageStatus.READY_TO_PROVE]: <ProveWithdrawal withdrawal={withdrawal} />,
    [MessageStatus.READY_FOR_RELAY]: (
      <ClaimEvmWithdrawal withdrawal={withdrawal} />
    ),
  }
  return map[withdrawal.status]
}

type Props = {
  onClose: () => void
  withdrawal: ToEvmWithdrawOperation
}

const ReviewContent = function ({
  fromToken,
  onClose,
  withdrawal,
}: Props & {
  fromToken: EvmToken
}) {
  const fromChain = useChain(withdrawal.l2ChainId)!
  const toChain = useChain(withdrawal.l1ChainId)!
  const [operationStatus] = useContext(ToEvmWithdrawalContext)
  const t = useTranslations('tunnel-page.review-withdrawal')

  const {
    fees: claimWithdrawalTokenGasFees,
    isError: isClaimWithdrawalTokenGasFeesError,
  } = useEstimateFinalizeWithdrawalFees({
    withdrawal,
  })

  const {
    fees: proveWithdrawalTokenGasFees,
    isError: isProveWithdrawalTokenGasFeesError,
  } = useEstimateProveWithdrawalFees({
    enabled: withdrawal.status === MessageStatus.READY_TO_PROVE,
    withdrawal,
  })

  const { fees: withdrawGasFees, isError: isWithdrawGasFeesError } =
    useEstimateWithdrawFees({
      amount: BigInt(withdrawal.amount),
      enabled: withdrawal.status === MessageStatus.UNCONFIRMED_L1_TO_L2_MESSAGE,
      fromToken,
      l1ChainId: withdrawal.l1ChainId,
      to: withdrawal.to as Address,
    })

  const getWithdrawalStatus = function () {
    const map: Partial<Record<MessageStatusType, ProgressStatusType>> = {
      [MessageStatus.UNCONFIRMED_L1_TO_L2_MESSAGE]: ProgressStatus.NOT_READY,
      [MessageStatus.STATE_ROOT_NOT_PUBLISHED]: ProgressStatus.PROGRESS,
      [MessageStatus.FAILED_L1_TO_L2_MESSAGE]: ProgressStatus.FAILED,
    }
    return map[withdrawal.status] ?? ProgressStatus.COMPLETED
  }

  const steps: StepPropsWithoutPosition[] = []

  const getInitiateWithdrawStep = () =>
    ({
      description: (
        <ChainLabel
          active={
            withdrawal.status === MessageStatus.UNCONFIRMED_L1_TO_L2_MESSAGE
          }
          chainId={fromChain.id}
          label={t('start-on', { networkName: fromChain.name })}
        />
      ),
      explorerChainId: withdrawal.l2ChainId,
      fees:
        withdrawGasFees !== undefined
          ? {
              amount: formatUnits(
                withdrawGasFees,
                fromChain.nativeCurrency.decimals,
              ),
              isError: isWithdrawGasFeesError,
              token: getNativeToken(fromChain.id),
            }
          : undefined,
      postAction: {
        description: <EvmWithdrawalWaitTimeToProve withdrawal={withdrawal} />,
        status: getWithdrawalStatus(),
      },
      status:
        withdrawal.status === MessageStatus.FAILED_L1_TO_L2_MESSAGE
          ? ProgressStatus.FAILED
          : withdrawal.status >= MessageStatus.STATE_ROOT_NOT_PUBLISHED
            ? ProgressStatus.COMPLETED
            : ProgressStatus.PROGRESS,
      txHash: withdrawal.transactionHash,
    }) satisfies StepPropsWithoutPosition

  const getClaimStatus = function () {
    if (withdrawal.status === MessageStatus.RELAYED) {
      return ProgressStatus.COMPLETED
    }
    if (withdrawal.status !== MessageStatus.READY_FOR_RELAY) {
      return ProgressStatus.NOT_READY
    }

    const map: Partial<
      Record<ToEvmWithdrawOperationStatuses, ProgressStatusType>
    > = {
      claiming: ProgressStatus.PROGRESS,
      failed: ProgressStatus.FAILED,
      rejected: ProgressStatus.REJECTED,
    }
    return map[operationStatus] ?? ProgressStatus.READY
  }

  const getProveStatus = function () {
    if (withdrawal.status < MessageStatus.READY_TO_PROVE) {
      return ProgressStatus.NOT_READY
    }
    if (withdrawal.status >= MessageStatus.IN_CHALLENGE_PERIOD) {
      return ProgressStatus.COMPLETED
    }
    const map: Partial<
      Record<ToEvmWithdrawOperationStatuses, ProgressStatusType>
    > = {
      failed: ProgressStatus.FAILED,
      proving: ProgressStatus.PROGRESS,
      rejected: ProgressStatus.REJECTED,
    }
    return map[operationStatus] ?? ProgressStatus.READY
  }

  const getProveStep = () =>
    ({
      description: (
        <ChainLabel
          active={withdrawal.status === MessageStatus.READY_TO_PROVE}
          chainId={toChain.id}
          label={t('prove-on', { networkName: toChain.name })}
        />
      ),
      explorerChainId: withdrawal.l1ChainId,
      fees:
        proveWithdrawalTokenGasFees !== BigInt(0)
          ? {
              amount: formatUnits(
                proveWithdrawalTokenGasFees,
                toChain.nativeCurrency.decimals,
              ),
              isError: isProveWithdrawalTokenGasFeesError,
              token: getNativeToken(toChain.id),
            }
          : undefined,
      postAction: {
        description: (
          <EvmWithdrawalWaitTimeToFinalize withdrawal={withdrawal} />
        ),
        status:
          withdrawal.status >= MessageStatus.READY_FOR_RELAY
            ? ProgressStatus.COMPLETED
            : withdrawal.status === MessageStatus.IN_CHALLENGE_PERIOD
              ? ProgressStatus.PROGRESS
              : ProgressStatus.NOT_READY,
      },
      status: getProveStatus(),
      txHash: withdrawal.proveTxHash,
    }) satisfies StepPropsWithoutPosition

  const getClaimStep = () =>
    ({
      description: (
        <ChainLabel
          active={withdrawal.status === MessageStatus.READY_FOR_RELAY}
          chainId={toChain.id}
          label={t('claim-your-funds', { networkName: toChain.name })}
        />
      ),
      explorerChainId: withdrawal.l1ChainId,
      fees:
        claimWithdrawalTokenGasFees !== BigInt(0)
          ? {
              amount: formatUnits(
                claimWithdrawalTokenGasFees,
                toChain.nativeCurrency.decimals,
              ),
              isError: isClaimWithdrawalTokenGasFeesError,
              token: getNativeToken(toChain.id),
            }
          : undefined,
      status: getClaimStatus(),
      txHash: withdrawal.claimTxHash,
    }) satisfies StepPropsWithoutPosition

  steps.push(getInitiateWithdrawStep())
  steps.push(getProveStep())
  steps.push(getClaimStep())

  return (
    <Operation
      amount={withdrawal.amount}
      callToAction={getCallToAction(withdrawal)}
      heading={t('heading')}
      onClose={onClose}
      steps={steps}
      subheading={
        withdrawal.status === MessageStatus.RELAYED
          ? t('your-withdraw-is-completed')
          : t('withdraw-on-its-way')
      }
      token={fromToken}
    />
  )
}

export const ReviewEvmWithdrawal = function ({ onClose, withdrawal }: Props) {
  const { data: fromToken } = useToken({
    address: withdrawal.l2Token,
    chainId: withdrawal.l2ChainId,
  })

  const tokensLoaded = !!fromToken

  return (
    <ToEvmWithdrawalProvider>
      {tokensLoaded ? (
        <ReviewContent
          fromToken={fromToken as EvmToken}
          onClose={onClose}
          withdrawal={withdrawal}
        />
      ) : null}
    </ToEvmWithdrawalProvider>
  )
}
