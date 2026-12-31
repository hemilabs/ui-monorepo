import { getAddress } from 'viem'
import { describe, expect, it } from 'vitest'

import { tvlTokens } from '../src/tvlTokens.ts'

describe('tvlTokens', function () {
  it('has checksummed addresses', function () {
    tvlTokens.forEach(function ({ address }) {
      expect(address).toBe(getAddress(address))
    })
  })

  it('has no duplicate addresses', function () {
    const addresses = tvlTokens.map(({ address }) => address.toLowerCase())
    expect(new Set(addresses).size).toBe(addresses.length)
  })
})
