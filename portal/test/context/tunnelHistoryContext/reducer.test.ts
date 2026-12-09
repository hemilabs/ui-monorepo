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
})
