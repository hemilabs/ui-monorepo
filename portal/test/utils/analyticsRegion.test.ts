import { isAnalyticsAllowed } from 'utils/analyticsRegion'
import { describe, expect, it } from 'vitest'

describe('isAnalyticsAllowed', function () {
  it('allows the US', function () {
    expect(isAnalyticsAllowed({ country: 'US' })).toBe(true)
  })

  it.each([
    ['Germany', { country: 'DE' }],
    ['lowercase Germany', { country: 'de' }],
    ['Tor', { country: 'T1' }],
    ['unknown location', { country: 'XX' }],
    ['missing country', {}],
    ['missing Cloudflare data', undefined],
  ])('does not allow %s', function (_name, cf) {
    expect(isAnalyticsAllowed(cf)).toBe(false)
  })
})
