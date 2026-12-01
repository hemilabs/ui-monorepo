import { resolveRewardsPaused } from 'app/[locale]/hemi-stake/_utils/rewardsPaused'
import { describe, expect, it } from 'vitest'

describe('resolveRewardsPaused', function () {
  it('should block without reporting a pause when system state is missing', function () {
    expect(
      resolveRewardsPaused({
        isError: false,
        systemState: undefined,
      }),
    ).toEqual({ isBlocked: true, isPaused: false })
  })

  it('should block without reporting a pause when the query is in error', function () {
    expect(
      resolveRewardsPaused({
        isError: true,
        systemState: { paused: false },
      }),
    ).toEqual({ isBlocked: true, isPaused: false })
  })

  it('should not report a cached pause when the query is in error', function () {
    expect(
      resolveRewardsPaused({
        isError: true,
        systemState: { paused: true },
      }),
    ).toEqual({ isBlocked: true, isPaused: false })
  })

  it('should allow claiming when the query succeeds and rewards are not paused', function () {
    expect(
      resolveRewardsPaused({
        isError: false,
        systemState: { paused: false },
      }),
    ).toEqual({ isBlocked: false, isPaused: false })
  })

  it('should block and report a pause when the query succeeds and rewards are paused', function () {
    expect(
      resolveRewardsPaused({
        isError: false,
        systemState: { paused: true },
      }),
    ).toEqual({ isBlocked: true, isPaused: true })
  })
})
