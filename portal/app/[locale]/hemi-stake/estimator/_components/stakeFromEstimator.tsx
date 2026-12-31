import { LazyConnectEvmWallet } from 'components/lazyConnectEvmWallet'
import { useHemiToken } from 'hooks/useHemiToken'
import { type SubmitEvent } from 'react'
import { useTranslations } from 'use-intl'
import { walletIsConnected } from 'utils/wallet'
import { useAccount } from 'wagmi'

import { SubmitStake } from '../../_components/submitStake'
import { useStakingDashboard } from '../../_context/stakingDashboardContext'
import { type useStakeSubmission } from '../../_hooks/useStakeSubmission'
import { useStakingPositions } from '../../_hooks/useStakingPositions'
import { useEstimator } from '../_context/estimatorContext'

type Props = {
  submission: ReturnType<typeof useStakeSubmission>
}

export const StakeFromEstimator = function ({ submission }: Props) {
  const { amount, autoRelock, inputDays, lockupDays } = useEstimator()
  const { updateAutoRelock, updateInput, updateInputDays, updateLockupDays } =
    useStakingDashboard()
  const t = useTranslations()
  const token = useHemiToken()
  const { status } = useAccount()

  useStakingPositions()

  const {
    canStake,
    isAllowanceError,
    isAllowanceLoading,
    isRunningOperation,
    needsApproval,
    operationRunning,
    submit,
    validationError,
  } = submission

  if (!walletIsConnected(status)) {
    return (
      <LazyConnectEvmWallet
        buttonSize="xLarge"
        text={t('common.connect-wallet')}
      />
    )
  }

  const handleSubmit = function (e: SubmitEvent) {
    e.preventDefault()
    updateAutoRelock(autoRelock)
    updateInput(amount)
    updateInputDays(inputDays)
    updateLockupDays(lockupDays)
    submit()
  }

  return (
    <form className="flex w-full [&>button]:w-full" onSubmit={handleSubmit}>
      <SubmitStake
        canStake={canStake}
        isAllowanceError={isAllowanceError}
        isAllowanceLoading={isAllowanceLoading}
        isRunningOperation={isRunningOperation}
        needsApproval={needsApproval}
        operationRunning={operationRunning}
        token={token}
        validationError={validationError}
      />
    </form>
  )
}
