import { Button } from 'components/button'
import { InfoIcon } from 'components/icons/infoIcon'
import { Tooltip } from 'components/tooltip'
import { useMemo } from 'react'
import { type StakingPosition } from 'types/stakingDashboard'
import { useTranslations } from 'use-intl'

import { useStakingDashboard } from '../../_context/stakingDashboardContext'
import { useClaimablePositions } from '../../_hooks/useClaimablePositions'
import {
  useCollectRewards,
  useIsCollectingRewards,
} from '../../_hooks/useCollectAllRewards'
import { useDrawerStakingQueryString } from '../../_hooks/useDrawerStakingQueryString'
import { useRewardsPaused } from '../../_hooks/useRewardsPaused'

type Props = {
  positions: StakingPosition[] | undefined
}

export function ClaimAllRewards({ positions }: Props) {
  const t = useTranslations('hemi-stake.table')
  const { isBlocked, isPaused } = useRewardsPaused()
  const {
    collectRewardsDashboardOperation,
    updateCollectRewardsDashboardOperation,
  } = useStakingDashboard()
  const { setDrawerQueryString } = useDrawerStakingQueryString()
  const isCollecting = useIsCollectingRewards()

  const tokenIds = useMemo(
    () => positions?.map(({ tokenId }) => tokenId) ?? [],
    [positions],
  )

  const { positions: claimablePositions } = useClaimablePositions(tokenIds)

  const { mutate: runCollectRewards } = useCollectRewards({
    tokenIds,
    updateCollectRewardsDashboardOperation,
  })

  const positionsWithRewards = claimablePositions.filter(
    ({ transactions }) => transactions.length > 0,
  )

  if (positionsWithRewards.length < 2 && !isCollecting) {
    return null
  }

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
        size="xSmall"
      >
        <span className="flex items-center gap-x-1">
          {t(isCollecting ? 'claiming' : 'claim-all-rewards')}
          {showPaused ? <InfoIcon /> : null}
        </span>
      </Button>
    </Tooltip>
  )
}
