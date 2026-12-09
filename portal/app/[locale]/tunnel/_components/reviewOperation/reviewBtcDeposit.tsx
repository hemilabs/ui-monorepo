import { AddTokenToWallet } from 'components/addTokenToWallet'
import { ChainLabel } from 'components/reviewOperation/chainLabel'
import { Operation } from 'components/reviewOperation/operation'
import {
  ProgressStatus,
  type ProgressStatusType,
} from 'components/reviewOperation/progressStatus'
import { type StepPropsWithoutPosition } from 'components/reviewOperation/step'
import { Spinner } from 'components/spinner'
import { WarningBox } from 'components/warningBox'
import { useBitcoin } from 'hooks/useBitcoin'
import { useChain } from 'hooks/useChain'
import { useGetFeePrices } from 'hooks/useEstimateBtcFees'
import { useHemi } from 'hooks/useHemi'
import { useToken } from 'hooks/useToken'
import { useState } from 'react'
import { EvmToken, type BtcToken } from 'types/token'
import {
  type BtcDepositOperation,
  BtcDepositStatus,
  type BtcDepositStatusType,
} from 'types/tunnel'
import { useTranslations } from 'use-intl'
import { getNativeToken } from 'utils/nativeToken'
import { formatUnits } from 'viem'
import { useAccount } from 'wagmi'

import { useEstimateBtcDepositFees } from '../../_hooks/useEstimateBtcDepositFees'
import { ConfirmBtcDeposit } from '../confirmBtcDeposit'
import { RetryBtcDeposit } from '../retryBtcDeposit'

const getCallToAction = function (
  deposit: BtcDepositOperation,
  onFailureChange: (failed: boolean) => void,
) {
  switch (deposit.status) {
    case BtcDepositStatus.BTC_TX_FAILED:
      return <RetryBtcDeposit deposit={deposit} />
    case BtcDepositStatus.READY_TO_MANUAL_CONFIRM:
    case BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMING:
    case BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMATION_TX_FAILED:
      return (
        <ConfirmBtcDeposit
          deposit={deposit}
          onFailureChange={onFailureChange}
        />
      )
    default:
      return null
  }
}

const ExpectedManualConfirmationDepositTimeHours = 3

type Props = {
  deposit: BtcDepositOperation
  onClose: () => void
}

const ReviewContent = function ({
  deposit,
  fromToken,
  onClose,
  toToken,
}: Props & { fromToken: BtcToken; toToken: EvmToken }) {
  const depositStatus = deposit.status ?? BtcDepositStatus.BTC_TX_PENDING
  const [failedConfirmationHash, setFailedConfirmationHash] = useState<
    BtcDepositOperation['transactionHash'] | undefined
  >(undefined)

  const { isConnected } = useAccount()
  const bitcoin = useBitcoin()

  const hemi = useHemi()
  const l2chain = useChain(deposit.l2ChainId)!

  // Fees for bitcoin deposit
  const { feePrices } = useGetFeePrices()
  const tCommon = useTranslations('common')
  const t = useTranslations('tunnel-page.review-deposit')

  const showDepositConfirmationFees =
    isConnected &&
    [
      BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMING,
      BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMATION_TX_FAILED,
      BtcDepositStatus.READY_TO_MANUAL_CONFIRM,
    ].includes(depositStatus)

  const { fees: estimatedFees, isError: isEstimatedFeesError } =
    useEstimateBtcDepositFees({
      deposit,
      enabled: showDepositConfirmationFees,
    })

  const shouldAddManualConfirmationStep = () =>
    [
      BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMING,
      BtcDepositStatus.READY_TO_MANUAL_CONFIRM,
      BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMATION_TX_FAILED,
      BtcDepositStatus.BTC_DEPOSITED_MANUALLY,
    ].includes(deposit.status)

  const steps: StepPropsWithoutPosition[] = []

  const getDepositStep = function (): StepPropsWithoutPosition {
    const statusMap: Partial<Record<BtcDepositStatusType, ProgressStatusType>> =
      {
        [BtcDepositStatus.BTC_TX_PENDING]: ProgressStatus.PROGRESS,
        [BtcDepositStatus.BTC_TX_FAILED]: ProgressStatus.FAILED,
      }

    const postActionStatusMap: Partial<
      Record<BtcDepositStatusType, ProgressStatusType>
    > = {
      [BtcDepositStatus.BTC_TX_PENDING]: ProgressStatus.NOT_READY,
      [BtcDepositStatus.BTC_TX_CONFIRMED]: ProgressStatus.PROGRESS,
      [BtcDepositStatus.BTC_TX_FAILED]: ProgressStatus.NOT_READY,
    }

    return {
      description: (
        <ChainLabel
          active={depositStatus === BtcDepositStatus.BTC_TX_PENDING}
          chainId={bitcoin.id}
          label={t('start-on', { networkName: bitcoin.name })}
        />
      ),
      explorerChainId: deposit.l1ChainId,
      fees:
        [
          BtcDepositStatus.BTC_TX_PENDING,
          BtcDepositStatus.BTC_TX_FAILED,
        ].includes(depositStatus) && feePrices?.fastestFee
          ? {
              amount: feePrices?.fastestFee?.toString(),
              // Bitcoin fees use a special symbol
              token: { ...getNativeToken(bitcoin.id), symbol: 'sat/vB' },
            }
          : undefined,
      postAction: {
        description: tCommon.rich('wait-hours', {
          hours: () =>
            tCommon('hours', {
              hours: ExpectedManualConfirmationDepositTimeHours,
            }),
        }),
        status: postActionStatusMap[depositStatus] ?? ProgressStatus.COMPLETED,
      },
      status: statusMap[depositStatus] ?? ProgressStatus.COMPLETED,
      txHash: deposit.transactionHash,
    }
  }

  const getDepositFinalizedStep = function (): StepPropsWithoutPosition {
    const statusMap: Partial<Record<BtcDepositStatusType, ProgressStatusType>> =
      {
        [BtcDepositStatus.READY_TO_MANUAL_CONFIRM]: ProgressStatus.FAILED,
        [BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMING]: ProgressStatus.FAILED,
        [BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMATION_TX_FAILED]:
          ProgressStatus.FAILED,
        [BtcDepositStatus.BTC_DEPOSITED]: ProgressStatus.COMPLETED,
        [BtcDepositStatus.BTC_DEPOSITED_MANUALLY]: ProgressStatus.FAILED,
        [BtcDepositStatus.BTC_TX_FAILED]: ProgressStatus.FAILED,
      }

    return {
      description: (
        <ChainLabel
          active={depositStatus === BtcDepositStatus.BTC_TX_CONFIRMED}
          chainId={deposit.l2ChainId}
          label={t('get-your-funds-on', { networkName: l2chain.name })}
        />
      ),
      explorerChainId: deposit.l2ChainId,
      status: statusMap[depositStatus] ?? ProgressStatus.NOT_READY,
      txHash: deposit.confirmationTransactionHash,
    }
  }

  const getManualConfirmationStep = function (): StepPropsWithoutPosition {
    const getConfirmDepositStatus = function () {
      if (
        deposit.status === BtcDepositStatus.READY_TO_MANUAL_CONFIRM &&
        failedConfirmationHash === deposit.transactionHash
      ) {
        return ProgressStatus.FAILED
      }
      if (deposit.status === BtcDepositStatus.BTC_DEPOSITED_MANUALLY) {
        return ProgressStatus.COMPLETED
      }
      const map: Partial<Record<BtcDepositStatusType, ProgressStatusType>> = {
        [BtcDepositStatus.READY_TO_MANUAL_CONFIRM]: ProgressStatus.READY,
        [BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMING]: ProgressStatus.PROGRESS,
        [BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMATION_TX_FAILED]:
          ProgressStatus.FAILED,
        [BtcDepositStatus.BTC_DEPOSITED_MANUALLY]: ProgressStatus.COMPLETED,
      }
      return map[deposit.status] ?? ProgressStatus.NOT_READY
    }

    return {
      description: (
        <ChainLabel
          active={depositStatus === BtcDepositStatus.READY_TO_MANUAL_CONFIRM}
          chainId={deposit.l2ChainId}
          label={t('confirm-deposit-on', { networkName: l2chain.name })}
        />
      ),
      explorerChainId: deposit.l2ChainId,
      fees: showDepositConfirmationFees
        ? {
            amount: formatUnits(estimatedFees, hemi.nativeCurrency.decimals),
            isError: isEstimatedFeesError,
            token: getNativeToken(hemi.id),
          }
        : undefined,
      separator: true,
      status: getConfirmDepositStatus(),
      txHash: deposit.confirmationTransactionHash,
    }
  }

  steps.push(getDepositStep())
  steps.push(getDepositFinalizedStep())

  if (shouldAddManualConfirmationStep()) {
    steps.push(getManualConfirmationStep())
  }

  const getBottomSection = function () {
    if (
      [
        BtcDepositStatus.READY_TO_MANUAL_CONFIRM,
        BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMING,
        BtcDepositStatus.DEPOSIT_MANUAL_CONFIRMATION_TX_FAILED,
      ].includes(deposit.status)
    ) {
      return (
        <div className="px-4 py-4 md:px-6">
          <WarningBox
            heading={t('we-could-not-process-this-deposit')}
            subheading={t('click-to-confirm')}
          />
        </div>
      )
    }
    // Only show the option to add the token if the deposit is completed
    if (
      [
        BtcDepositStatus.BTC_DEPOSITED,
        BtcDepositStatus.BTC_DEPOSITED_MANUALLY,
      ].includes(depositStatus)
    ) {
      return (
        <AddTokenToWallet
          labels={{
            error: t('add-token-to-wallet-error'),
            idle: t('add-token-to-wallet-idle'),
            pending: t('add-token-to-wallet-pending'),
            success: t('add-token-to-wallet-success'),
          }}
          token={toToken}
        />
      )
    }
    return null
  }

  return (
    <Operation
      amount={deposit.amount}
      bottomSection={getBottomSection()}
      callToAction={getCallToAction(deposit, failed =>
        setFailedConfirmationHash(failed ? deposit.transactionHash : undefined),
      )}
      heading={t('review-deposit')}
      onClose={onClose}
      steps={steps}
      subheading={
        depositStatus === BtcDepositStatus.BTC_DEPOSITED
          ? t('your-deposit-is-complete')
          : t('btc-deposit-come-back-delay-note', {
              hours: ExpectedManualConfirmationDepositTimeHours,
            })
      }
      token={fromToken}
    />
  )
}

export const ReviewBtcDeposit = function ({ deposit, onClose }: Props) {
  const { data: fromToken } = useToken({
    address: deposit.l1Token,
    chainId: deposit.l1ChainId,
  })

  const { data: toToken } = useToken({
    address: deposit.l2Token,
    chainId: deposit.l2ChainId,
  })

  const tokensLoaded = !!fromToken && !!toToken

  return (
    <>
      {tokensLoaded ? (
        <ReviewContent
          deposit={deposit}
          fromToken={fromToken as BtcToken}
          onClose={onClose}
          toToken={toToken as EvmToken}
        />
      ) : (
        <div className="box-border flex h-full min-h-[80dvh] w-full items-center justify-center md:min-h-0">
          <Spinner size="medium" variant="orange" />
        </div>
      )}
    </>
  )
}
