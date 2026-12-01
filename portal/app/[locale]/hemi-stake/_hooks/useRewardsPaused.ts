import { resolveRewardsPaused } from '../_utils/rewardsPaused'

import { useEpochSystemState } from './useEpochSystemState'

/**
 * Whether claiming is stopped right now.
 */
export const useRewardsPaused = function () {
  const { data: systemState, isError } = useEpochSystemState()

  return resolveRewardsPaused({ isError, systemState })
}
