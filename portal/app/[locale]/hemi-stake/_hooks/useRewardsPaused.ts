import { resolveRewardsPaused } from '../_utils/rewardsPaused'

import { useEpochSystemState } from './useEpochSystemState'

export const useRewardsPaused = function () {
  const { data: systemState, isError } = useEpochSystemState()

  return resolveRewardsPaused({ isError, systemState })
}
