import { toChecksumAddress } from 'utils/address'
import { describe, expect, it } from 'vitest'

describe('toChecksumAddress', function () {
  it('checksums a lowercase address', function () {
    expect(
      toChecksumAddress('0xd8da6bf26964af9d7eed9e03e53415d37aa96045'),
    ).toBe('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045')
  })

  it('fixes the checksum of a mixed-case address', function () {
    expect(
      toChecksumAddress('0xD8da6bf26964af9d7eed9e03e53415d37aa96045'),
    ).toBe('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045')
  })

  it('returns a value that is not an address as is', function () {
    expect(toChecksumAddress('not-an-address')).toBe('not-an-address')
  })
})
