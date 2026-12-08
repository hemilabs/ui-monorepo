import { describe, expect, it } from 'vitest'

import { isInsufficientNativeFee } from '../../../../../../../app/[locale]/hemi-earn/vault/[shareAddress]/_utils/failureReason'

describe('isInsufficientNativeFee', function () {
  it('matches the reason the library emits when the fee is not covered', function () {
    expect(isInsufficientNativeFee('insufficient balance for fee')).toBe(true)
  })

  it('does not match the insufficient token balance reason', function () {
    expect(isInsufficientNativeFee('insufficient balance')).toBe(false)
  })

  it('does not match a missing reason', function () {
    expect(isInsufficientNativeFee(undefined)).toBe(false)
  })
})
