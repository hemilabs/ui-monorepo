import { mapCustodyAddressToNewestVaultIndex } from 'utils/sync-history/custodyAddressVaultIndex'
import { describe, expect, it } from 'vitest'

describe('utils/sync-history/bitcoin', function () {
  it('maps shared custody addresses to their newest vault index', function () {
    const vaultIndexByCustodyAddress = mapCustodyAddressToNewestVaultIndex([
      { bitcoinCustodyAddress: 'tb1qshared', vaultIndex: 0 },
      { bitcoinCustodyAddress: 'tb1qother', vaultIndex: 1 },
      { bitcoinCustodyAddress: 'tb1qshared', vaultIndex: 2 },
    ])

    expect(vaultIndexByCustodyAddress.get('tb1qshared')).toBe(2)
    expect(vaultIndexByCustodyAddress.get('tb1qother')).toBe(1)
  })
})
