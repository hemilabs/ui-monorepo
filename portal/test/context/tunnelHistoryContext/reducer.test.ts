import {
  historyReducer,
  initialState,
} from 'context/tunnelHistoryContext/reducer'
import { type StorageChain } from 'context/tunnelHistoryContext/types'
import { describe, expect, it } from 'vitest'

describe('context/tunnelHistoryContext/reducer', function () {
  it('marks the failed chain as error', function () {
    const chain = {
      chainId: 11155111,
      chunkIndex: 0,
      content: [],
      fromBlock: 0,
      status: 'finished',
    } as StorageChain
    const state = {
      ...initialState,
      deposits: [chain],
      withdrawals: [chain],
    }

    const result = historyReducer(state, {
      payload: { chainId: chain.chainId },
      type: 'sync-error',
    })

    expect(result.deposits[0].status).toBe('error')
    expect(result.withdrawals[0].status).toBe('error')
    expect(result.status).toBe('error')
  })
})
