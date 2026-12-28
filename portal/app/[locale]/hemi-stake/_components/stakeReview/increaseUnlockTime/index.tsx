import { DrawerParagraph, DrawerTopSection } from 'components/drawer'
import { ChainLabel } from 'components/reviewOperation/chainLabel'
import {
  ProgressStatus,
  type ProgressStatusType,
} from 'components/reviewOperation/progressStatus'
import { type StepPropsWithoutPosition } from 'components/reviewOperation/step'
import { useHemi } from 'hooks/useHemi'
import { useHemiToken } from 'hooks/useHemiToken'
import { ReactNode, useState } from 'react'
import {
  StakingDashboardStatus,
  type StakingDashboardStatusType,
  type StakingOperationRunning,
} from 'types/stakingDashboard'
import { useTranslations } from 'use-intl'
import { getNativeToken } from 'utils/nativeToken'
import { formatUnits } from 'viem'

import { useStakingDashboard } from '../../../_context/stakingDashboardContext'
import { useEstimateIncreaseUnlockTimeFees } from '../../../_hooks/useEstimateIncreaseUnlockTimeFees'
import { useIncreaseUnlockTime } from '../../../_hooks/useIncreaseUnlockTime'
import { useIsOperatingPosition } from '../../../_hooks/usePositionOperation'
import {
  getMinExtensionDays,
  getUnlockInfo,
  maxDays,
  minDays,
} from '../../../_utils/lockCreationTimes'
import {
  getLockupErrorMessage,
  isValidLockup,
} from '../../../_utils/lockupError'

import { Preview } from './preview'
import { RetryIncreaseUnlockTime } from './retryIncreaseUnlockTime'

type Props = {
  onClose: VoidFunction
}

export const ReviewIncreaseUnlockTime = function ({ onClose }: Props) {
  const {
    resetStateAfterOperation,
    stakingDashboardOperation,
    updateStakingDashboardOperation,
  } = useStakingDashboard()
  const token = useHemiToken()

  const [operationRunning, setOperationRunning] =
    useState<StakingOperationRunning>('idle')

  // stakingDashboardOperation and stakingPosition will always be defined here
  const { input, inputDays, lockupDays, stakingPosition, transactionHash } =
    stakingDashboardOperation!
  const { effectiveLockEnd, tokenId } = stakingPosition!

  const stakingDashboardStatus =
    stakingDashboardOperation?.status ?? StakingDashboardStatus.STAKE_TX_PENDING

  const t = useTranslations()
  const tDrawer = useTranslations('hemi-stake.drawer')
  const hemi = useHemi()

  const {
    fees: increaseUnlockTimeFees,
    isError: isIncreaseUnlockTimeFeesError,
  } = useEstimateIncreaseUnlockTimeFees({
    lockupDays: lockupDays!,
    token,
    tokenId: BigInt(tokenId!),
  })

  const getGas = () => ({
    amount: formatUnits(increaseUnlockTimeFees, hemi.nativeCurrency.decimals),
    isError: isIncreaseUnlockTimeFeesError,
    label: t('common.network-gas-fee', { network: hemi.name }),
    token: getNativeToken(hemi.id),
  })

  const getStepFees = ({
    fee,
    isError,
    show,
  }: {
    fee: bigint
    isError: boolean
    show: boolean
  }) =>
    show
      ? ({
          amount: formatUnits(fee, hemi.nativeCurrency.decimals),
          isError,
          token: getNativeToken(hemi.id),
        } satisfies StepPropsWithoutPosition['fees'])
      : undefined

  const addIncreaseUnlockTimeStep = function () {
    const getStatus = function () {
      if (stakingDashboardStatus === undefined) {
        return ProgressStatus.NOT_READY
      }
      const statusMap: Partial<
        Record<StakingDashboardStatusType, ProgressStatusType>
      > = {
        [StakingDashboardStatus.STAKE_TX_PENDING]: ProgressStatus.PROGRESS,
        [StakingDashboardStatus.STAKE_TX_FAILED]: ProgressStatus.FAILED,
        [StakingDashboardStatus.STAKE_TX_CONFIRMED]: ProgressStatus.COMPLETED,
      }
      return statusMap[stakingDashboardStatus] ?? ProgressStatus.NOT_READY
    }

    const showFees = [
      StakingDashboardStatus.APPROVAL_TX_COMPLETED,
      StakingDashboardStatus.STAKE_TX_PENDING,
      StakingDashboardStatus.STAKE_TX_FAILED,
    ].includes(stakingDashboardStatus)

    return {
      description: (
        <ChainLabel
          active={
            stakingDashboardStatus === StakingDashboardStatus.STAKE_TX_PENDING
          }
          chainId={hemi.id}
          label={tDrawer('stake-token', {
            symbol: token.symbol,
          })}
        />
      ),
      explorerChainId: token.chainId,
      fees: getStepFees({
        fee: increaseUnlockTimeFees,
        isError: isIncreaseUnlockTimeFeesError,
        show: showFees,
      }),
      status: getStatus(),
      txHash: transactionHash,
    } satisfies StepPropsWithoutPosition
  }

  const getSteps = () => [addIncreaseUnlockTimeStep()]

  const getCallToAction = function (callStatus: StakingDashboardStatusType) {
    const map: Partial<Record<StakingDashboardStatusType, ReactNode>> = {
      [StakingDashboardStatus.APPROVAL_TX_FAILED]: <RetryIncreaseUnlockTime />,
      [StakingDashboardStatus.STAKE_TX_FAILED]: <RetryIncreaseUnlockTime />,
    }
    return map[callStatus]
  }

  const isRunningOperation = useIsOperatingPosition({
    chainId: token.chainId,
    tokenId: tokenId!,
  })

  const { mutate: increaseUnlockTime } = useIncreaseUnlockTime({
    lockupDays: lockupDays!,
    on(emitter, operation) {
      emitter.on('user-signed-increase-unlock-time', () =>
        setOperationRunning('staking'),
      )
      emitter.on('increase-unlock-time-transaction-succeeded', function () {
        if (operation.isCurrent()) {
          resetStateAfterOperation()
        }
      })
      emitter.on('increase-unlock-time-settled', () =>
        setOperationRunning('staked'),
      )
    },
    token,
    tokenId: tokenId!,
  })

  const getMinLocked = function () {
    if (effectiveLockEnd === undefined) {
      return minDays
    }
    const { currentTimeInSeconds, unlockTime } = getUnlockInfo({
      unlockTime: effectiveLockEnd,
    })
    return (
      getMinExtensionDays({ lockEnd: unlockTime, now: currentTimeInSeconds }) ??
      maxDays
    )
  }

  const minLocked = getMinLocked()

  const isValid = isValidLockup({ minLocked, value: lockupDays! })

  const lockupError = getLockupErrorMessage({ minLocked, value: lockupDays! })

  return (
    <>
      <div className="mb-3 flex min-h-21 flex-col gap-y-3">
        <DrawerTopSection
          heading={tDrawer('increase-unlock-time.heading', {
            symbol: token.symbol,
          })}
          onClose={onClose}
        />
        <DrawerParagraph>
          {tDrawer('increase-unlock-time.subheading', { symbol: token.symbol })}
        </DrawerParagraph>
      </div>
      <Preview
        callToAction={getCallToAction(stakingDashboardStatus)}
        gas={getGas()}
        input={input!}
        inputDays={inputDays!}
        isRunningOperation={isRunningOperation}
        isValid={isValid}
        lockupDays={lockupDays!}
        minLocked={minLocked}
        onSubmit={increaseUnlockTime}
        onUpdateInputDays={function (value) {
          updateStakingDashboardOperation({
            inputDays: value,
          })
        }}
        onUpdateLockupDays={function (value) {
          updateStakingDashboardOperation({
            lockupDays: value,
          })
        }}
        operationRunning={operationRunning}
        steps={getSteps()}
        validationError={lockupError && t(lockupError.key, lockupError.values)}
      />
    </>
  )
}
