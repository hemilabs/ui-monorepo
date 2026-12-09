import { isUserRejection } from 'utils/isUserRejection'
import { describe, expect, it } from 'vitest'

describe('isUserRejection', function () {
  it('returns true for raw EIP-1193 rejection code', function () {
    expect(isUserRejection({ code: 4001 })).toBe(true)
  })

  it('returns false for revert and other provider codes', function () {
    expect(isUserRejection({ code: 4900 })).toBe(false)
    expect(isUserRejection({ name: 'ContractFunctionRevertedError' })).toBe(
      false,
    )
  })
})
