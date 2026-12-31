import { isStakingDashboardEnabledOnTestnet } from 'app/[locale]/hemi-stake/_utils/isStakingDashboardEnabledOnTestnet'
import { afterEach, describe, expect, it, vi } from 'vitest'

const envName = 'VITE_ENABLE_STAKE_GOVERNANCE_TESTNET'

describe('isStakingDashboardEnabledOnTestnet', function () {
  afterEach(function () {
    vi.unstubAllEnvs()
  })

  it('is always enabled on mainnet', function () {
    vi.stubEnv(envName, 'false')
    expect(isStakingDashboardEnabledOnTestnet('mainnet')).toBe(true)
  })

  it('is enabled on testnet when the flag is on', function () {
    vi.stubEnv(envName, 'true')
    expect(isStakingDashboardEnabledOnTestnet('testnet')).toBe(true)
  })

  it('is disabled on testnet when the flag is off', function () {
    vi.stubEnv(envName, 'false')
    expect(isStakingDashboardEnabledOnTestnet('testnet')).toBe(false)
  })
})
