type RewardsPausedInput = {
  isError: boolean
  systemState: { paused: boolean } | undefined
}

export const resolveRewardsPaused = function ({
  isError,
  systemState,
}: RewardsPausedInput) {
  if (isError) {
    return true
  }
  return systemState?.paused !== false
}
