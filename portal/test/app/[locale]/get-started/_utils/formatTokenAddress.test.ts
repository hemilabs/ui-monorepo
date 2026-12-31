import { formatTokenAddress } from 'app/[locale]/get-started/_utils/formatTokenAddress'
import { NativeTokenSpecialAddressOnL2 } from 'tokenList/nativeTokens'
import { describe, expect, it } from 'vitest'

describe('formatTokenAddress', function () {
  it('returns a native token address as is', function () {
    expect(formatTokenAddress(NativeTokenSpecialAddressOnL2)).toBe(
      NativeTokenSpecialAddressOnL2,
    )
  })

  it('returns a value that is not an address as is', function () {
    expect(formatTokenAddress('0x123')).toBe('0x123')
  })

  it('shortens an EVM address', function () {
    expect(
      formatTokenAddress('0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'),
    ).toBe('0xA0b8...eB48')
  })
})
