import { calculateSkip } from 'utils/sync-history/common'
import { describe, expect, it } from 'vitest'

const operations = [{ blockNumber: 10 }, { blockNumber: 20 }]

describe('calculateSkip', function () {
  it('adds the limit to the skip', function () {
    expect(calculateSkip({ limit: 100, operations, skip: 0 })).toEqual({
      skip: 100,
    })
  })

  it('still adds the limit at a skip of 4900', function () {
    expect(calculateSkip({ limit: 100, operations, skip: 4900 })).toEqual({
      skip: 5000,
    })
  })

  it('moves to the block of the last operation above 4900', function () {
    expect(calculateSkip({ limit: 100, operations, skip: 4901 })).toEqual({
      fromBlock: 20,
      skip: 0,
    })
  })

  it('moves to block 0 when there are no operations', function () {
    expect(calculateSkip({ limit: 100, operations: [], skip: 5000 })).toEqual({
      fromBlock: 0,
      skip: 0,
    })
  })
})
