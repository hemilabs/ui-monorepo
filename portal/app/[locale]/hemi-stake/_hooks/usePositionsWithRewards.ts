import { useMemo } from 'react'
import { type StakingPosition } from 'types/stakingDashboard'

import { useClaimablePositions } from './useClaimablePositions'

export const usePositionsWithRewards = function (
  positions: StakingPosition[] | undefined,
) {
  const tokenIds = useMemo(
    () => positions?.map(({ tokenId }) => tokenId) ?? [],
    [positions],
  )
  const { positions: claimablePositions } = useClaimablePositions(tokenIds)
  const positionsWithRewards = claimablePositions.filter(
    ({ transactions }) => transactions.length > 0,
  )
  return { positionsWithRewards, tokenIds }
}
