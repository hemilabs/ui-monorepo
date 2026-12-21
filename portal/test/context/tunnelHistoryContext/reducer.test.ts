import {
  historyReducer,
  initialState,
} from 'context/tunnelHistoryContext/reducer'
import { type StorageChain } from 'context/tunnelHistoryContext/types'
import { describe, expect, it } from 'vitest'

describe('context/tunnelHistoryContext/reducer', function () {
  it('marks only the failed chain as error', function () {
    const chain = {
      chainId: 11155111,
      chunkIndex: 0,
      content: [],
      fromBlock: 0,
      status: 'finished',
    } as StorageChain
    const otherChain = { ...chain, chainId: 1 }
    const state = {
      ...initialState,
      deposits: [chain, otherChain],
      withdrawals: [chain, otherChain],
    }

    const result = historyReducer(state, {
      payload: { chainId: chain.chainId },
      type: 'sync-error',
    })

    expect(result.deposits[0].status).toBe('error')
    expect(result.withdrawals[0].status).toBe('error')
    expect(result.deposits[1]).toEqual(otherChain)
    expect(result.withdrawals[1]).toEqual(otherChain)
    expect(result.status).toBe('error')
  })

  it('keeps the address the history was restored for until a reset', function () {
    const address = '0x1234567890123456789012345678901234567890'

    const restored = historyReducer(initialState, {
      payload: { address, deposits: [], withdrawals: [] },
      type: 'restore',
    })
    const synced = historyReducer(restored, {
      payload: { chainId: 1 },
      type: 'sync',
    })

    expect(synced.address).toBe(address)
    expect(historyReducer(synced, { type: 'reset' }).address).toBeUndefined()
  })
})
