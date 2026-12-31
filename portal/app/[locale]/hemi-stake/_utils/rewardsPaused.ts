type RewardsPausedInput = {
  isError: boolean
  systemState: { paused: boolean } | undefined
}

export const resolveRewardsPaused = ({
  isError,
  systemState,
}: RewardsPausedInput) => ({
  isBlocked: isError || systemState?.paused !== false,
  isPaused: !isError && systemState?.paused === true,
})
