import { Button, type ButtonSize } from 'components/button'
import { InfoIcon } from 'components/icons/infoIcon'
import { Tooltip } from 'components/tooltip'
import { useCollectRewardsOperation } from 'context/collectRewardsOperationContext'
import { type StakingPosition } from 'types/stakingDashboard'
import { useTranslations } from 'use-intl'

import {
  useCollectRewards,
  useIsCollectingRewards,
} from '../../_hooks/useCollectAllRewards'
import { useDrawerStakingQueryString } from '../../_hooks/useDrawerStakingQueryString'
import { usePositionsWithRewards } from '../../_hooks/usePositionsWithRewards'
import { useRewardsPaused } from '../../_hooks/useRewardsPaused'

export const ClaimRewardsButton = function ({
  size,
  tokenIds,
}: {
  size: ButtonSize
  tokenIds: bigint[]
}) {
  const t = useTranslations('hemi-stake.table')
  const { isBlocked, isPaused } = useRewardsPaused()
  const {
    collectRewardsDashboardOperation,
    updateCollectRewardsDashboardOperation,
  } = useCollectRewardsOperation()
  const { setDrawerQueryString } = useDrawerStakingQueryString()
  const isCollecting = useIsCollectingRewards()

  const { mutate: runCollectRewards } = useCollectRewards({
    tokenIds,
    updateCollectRewardsDashboardOperation,
  })

  const handleClick = function () {
    if (isCollecting) {
      setDrawerQueryString('claimingRewards')
      return
    }
    runCollectRewards()
  }

  const showPaused = isPaused && !isCollecting

  return (
    <Tooltip
      disabled={!showPaused}
      text={t('claiming-paused')}
      variant="simple"
    >
      <Button
        disabled={
          (isBlocked && !isCollecting) ||
          (isCollecting && !collectRewardsDashboardOperation)
        }
        onClick={handleClick}
        size={size}
      >
        <span className="flex items-center gap-x-1">
          {t(isCollecting ? 'claiming' : 'claim-all-rewards')}
          {showPaused ? <InfoIcon /> : null}
        </span>
      </Button>
    </Tooltip>
  )
}

type Props = {
  positions: StakingPosition[] | undefined
}

export function ClaimAllRewards({ positions }: Props) {
  const isCollecting = useIsCollectingRewards()
  const { positionsWithRewards, tokenIds } = usePositionsWithRewards(positions)

  if (positionsWithRewards.length < 2 && !isCollecting) {
    return null
  }

  return <ClaimRewardsButton size="xSmall" tokenIds={tokenIds} />
}
