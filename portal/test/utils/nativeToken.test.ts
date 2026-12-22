import { NativeTokenSpecialAddressOnL2 } from 'tokenList/nativeTokens'
import {
  getNativeToken,
  isNativeAddress,
  isNativeToken,
} from 'utils/nativeToken'
import { zeroAddress } from 'viem'
import { mainnet } from 'viem/chains'
import { describe, expect, it } from 'vitest'

const erc20Address = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'

describe('isNativeAddress', function () {
  it('is true for the zero address', function () {
    expect(isNativeAddress(zeroAddress)).toBe(true)
  })

  it('is true for a symbol used as address', function () {
    expect(isNativeAddress('ETH')).toBe(true)
  })

  it('is true for the OP special address in any case', function () {
    expect(isNativeAddress(NativeTokenSpecialAddressOnL2.toLowerCase())).toBe(
      true,
    )
  })

  it('is false for an ERC-20 address', function () {
    expect(isNativeAddress(erc20Address)).toBe(false)
  })
})

describe('isNativeToken', function () {
  it('checks the token address', function () {
    expect(isNativeToken({ address: 'ETH' })).toBe(true)
    expect(isNativeToken({ address: erc20Address })).toBe(false)
  })
})

describe('getNativeToken', function () {
  it('returns the native token of the chain', function () {
    expect(getNativeToken(mainnet.id)).toMatchObject({
      address: 'ETH',
      chainId: mainnet.id,
    })
  })

  it('throws for a chain without a native token', function () {
    expect(() => getNativeToken(123456789)).toThrow(
      'Could not find native token for chainId 123456789',
    )
  })
})
