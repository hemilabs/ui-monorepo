import { Button } from 'components/button'
import { SubmitWhenConnectedToChain } from 'components/submitWhenConnectedToChain'
import { useCollectRewardsOperation } from 'context/collectRewardsOperationContext'
import { useHemi } from 'hooks/useHemi'
import { type SubmitEvent } from 'react'
import { CollectAllRewardsDashboardStatus } from 'types/stakingDashboard'
import { useTranslations } from 'use-intl'

import {
  useCollectRewards,
  useIsCollectingRewards,
} from '../../_hooks/useCollectAllRewards'
import { useRewardsPaused } from '../../_hooks/useRewardsPaused'

export const RetryCollectRewards = function () {
  const {
    collectRewardsDashboardOperation,
    updateCollectRewardsDashboardOperation,
  } = useCollectRewardsOperation()

  const hemi = useHemi()
  const t = useTranslations()

  // collectRewardsDashboardOperation is defined because this component is only rendered in that case
  const { steps = [] } = collectRewardsDashboardOperation!

  const tokenIds = [...new Set(steps.map(({ tokenId }) => tokenId))]
  const completedSteps = steps.filter(
    step =>
      step.status === CollectAllRewardsDashboardStatus.COLLECT_TX_CONFIRMED,
  )

  const { isBlocked } = useRewardsPaused()

  const isCollecting = useIsCollectingRewards()

  const { mutate: runCollectRewards } = useCollectRewards({
    completedSteps,
    tokenIds,
    updateCollectRewardsDashboardOperation,
  })

  const handleRetry = function (e: SubmitEvent) {
    e.preventDefault()
    runCollectRewards()
  }

  return (
    <form className="flex w-full [&>button]:w-full" onSubmit={handleRetry}>
      <SubmitWhenConnectedToChain
        chainId={hemi.id}
        submitButton={
          <Button disabled={isCollecting || isBlocked} size="small">
            {t(
              isCollecting
                ? 'hemi-stake.claim-rewards.heading'
                : 'common.try-again',
            )}
          </Button>
        }
        submitButtonSize="small"
      />
    </form>
  )
}
