import { isUserRejection } from 'utils/isUserRejection'
import {
  BaseError,
  ContractFunctionRevertedError,
  UserRejectedRequestError,
} from 'viem'
import { describe, expect, it } from 'vitest'

describe('isUserRejection', function () {
  it('finds a user rejection nested inside viem errors', function () {
    const error = new BaseError('Transaction failed', {
      cause: new BaseError('RPC request failed', {
        cause: new UserRejectedRequestError(new Error('Cancelled')),
      }),
    })

    expect(isUserRejection(error)).toBe(true)
  })

  it('returns true for raw EIP-1193 rejection code', function () {
    expect(isUserRejection({ code: 4001 })).toBe(true)
  })

  it('returns false for revert and other provider codes', function () {
    expect(isUserRejection({ code: 4900 })).toBe(false)
    expect(
      isUserRejection(
        new ContractFunctionRevertedError({
          abi: [],
          functionName: 'unstake',
        }),
      ),
    ).toBe(false)
  })
})
