import { resolveRewardsPaused } from 'app/[locale]/hemi-stake/_utils/rewardsPaused'
import { describe, expect, it } from 'vitest'

describe('resolveRewardsPaused', function () {
  it('should return true when system state is missing', function () {
    expect(
      resolveRewardsPaused({
        isError: false,
        systemState: undefined,
      }),
    ).toBe(true)
  })

  it('should return true when the query is in error', function () {
    expect(
      resolveRewardsPaused({
        isError: true,
        systemState: { paused: false },
      }),
    ).toBe(true)
  })

  it('should allow claiming when the query succeeds and rewards are not paused', function () {
    expect(
      resolveRewardsPaused({
        isError: false,
        systemState: { paused: false },
      }),
    ).toBe(false)
  })

  it('should return the contract pause state when the query succeeds', function () {
    expect(
      resolveRewardsPaused({
        isError: false,
        systemState: { paused: true },
      }),
    ).toBe(true)
  })
})
