import { hemiMainnet } from 'networks/hemiMainnet'
import { mainnet } from 'networks/mainnet'
import { setImmediate } from 'node:timers/promises'
import {
  getEvmDeposits,
  getEvmWithdrawals,
  getLastIndexedBlock,
} from 'utils/subgraph'
import { chainConfiguration } from 'utils/sync-history/chainConfiguration'
import { createEvmSync } from 'utils/sync-history/evm'
import { describe, expect, it, vi } from 'vitest'

vi.mock('utils/subgraph', () => ({
  getEvmDeposits: vi.fn(),
  getEvmWithdrawals: vi.fn(),
  getLastIndexedBlock: vi.fn(),
}))

const address = '0x1234567890123456789012345678901234567890'

const lastIndexedBlocks = { [hemiMainnet.id]: 2000, [mainnet.id]: 1000 }

const page = (count: number, blockNumber: number) =>
  Array.from({ length: count }, (_, index) => ({
    blockNumber,
    transactionHash: `0x${blockNumber}${index}`,
  }))

const createSync = function ({
  depositsSyncInfo = { chunkIndex: 0, fromBlock: 50 },
  withdrawalsSyncInfo = { chunkIndex: 0, fromBlock: 60 },
} = {}) {
  vi.mocked(getLastIndexedBlock).mockImplementation(
    async chainId => lastIndexedBlocks[chainId],
  )
  const saveHistory = vi.fn()
  const { syncHistory } = createEvmSync({
    address,
    debug: vi.fn(),
    depositsSyncInfo,
    l1Chain: { id: mainnet.id },
    l2Chain: { id: hemiMainnet.id },
    saveHistory,
    withdrawalsSyncInfo,
  })
  return { saveHistory, syncHistory }
}

const savedOf = (saveHistory, type: string) =>
  saveHistory.mock.calls
    .map(([action]) => action)
    .filter(action => action.type === type)
    .map(({ payload }) => payload)

const pagingOf = (saved: { chunkIndex: number; fromBlock: number }[]) =>
  saved.map(({ chunkIndex, fromBlock }) => ({ chunkIndex, fromBlock }))

const skipsOf = mock => mock.mock.calls.map(([{ skip }]) => skip)

describe('createEvmSync', function () {
  describe('deposits', function () {
    it('saves a short page and moves past the last indexed block', async function () {
      vi.mocked(getEvmDeposits).mockResolvedValue(page(3, 70))
      vi.mocked(getEvmWithdrawals).mockResolvedValue([])
      const { saveHistory, syncHistory } = createSync()

      await syncHistory()

      expect(getEvmDeposits).toHaveBeenCalledExactlyOnceWith({
        address,
        chainId: mainnet.id,
        fromBlock: 50,
        limit: 100,
        skip: 0,
      })
      expect(savedOf(saveHistory, 'sync-deposits')).toEqual([
        {
          chainId: mainnet.id,
          chunkIndex: 0,
          content: page(3, 70),
          fromBlock: 1001,
        },
      ])
    })

    it('keeps paging while the pages are full', async function () {
      vi.mocked(getEvmDeposits)
        .mockResolvedValueOnce(page(100, 70))
        .mockResolvedValueOnce(page(100, 80))
        .mockResolvedValueOnce(page(99, 90))
      vi.mocked(getEvmWithdrawals).mockResolvedValue([])
      const { saveHistory, syncHistory } = createSync()

      await syncHistory()

      expect(skipsOf(getEvmDeposits)).toEqual([0, 100, 200])
      expect(pagingOf(savedOf(saveHistory, 'sync-deposits'))).toEqual([
        { chunkIndex: 0, fromBlock: 50 },
        { chunkIndex: 100, fromBlock: 50 },
        { chunkIndex: 0, fromBlock: 1001 },
      ])
    })

    it('starts from the chain minimum block on the first sync', async function () {
      vi.mocked(getEvmDeposits).mockResolvedValue([])
      vi.mocked(getEvmWithdrawals).mockResolvedValue([])
      const { syncHistory } = createSync({
        depositsSyncInfo: { chunkIndex: 0 },
      })

      await syncHistory()

      expect(getEvmDeposits).toHaveBeenCalledWith(
        expect.objectContaining({
          fromBlock: chainConfiguration[mainnet.id].minBlockToSync,
        }),
      )
    })

    it('reads the last indexed block before querying', async function () {
      vi.mocked(getEvmDeposits).mockResolvedValue([])
      vi.mocked(getEvmWithdrawals).mockResolvedValue([])
      const { syncHistory } = createSync()

      await syncHistory()

      const { calls, invocationCallOrder } = vi.mocked(getLastIndexedBlock).mock
      const l1BlockRead = calls.findIndex(([chainId]) => chainId === mainnet.id)
      expect(invocationCallOrder[l1BlockRead]).toBeLessThan(
        vi.mocked(getEvmDeposits).mock.invocationCallOrder[0],
      )
    })
  })

  describe('withdrawals', function () {
    it('reads the last indexed block before querying', async function () {
      vi.mocked(getEvmDeposits).mockResolvedValue([])
      vi.mocked(getEvmWithdrawals).mockResolvedValue([])
      const { syncHistory } = createSync()

      await syncHistory()

      const { calls, invocationCallOrder } = vi.mocked(getLastIndexedBlock).mock
      const l2BlockRead = calls.findIndex(
        ([chainId]) => chainId === hemiMainnet.id,
      )
      expect(invocationCallOrder[l2BlockRead]).toBeLessThan(
        vi.mocked(getEvmWithdrawals).mock.invocationCallOrder[0],
      )
    })

    it('resumes from the saved chunk and saves under the L1 chain', async function () {
      vi.mocked(getEvmDeposits).mockResolvedValue([])
      vi.mocked(getEvmWithdrawals).mockResolvedValue(page(2, 75))
      const { saveHistory, syncHistory } = createSync({
        withdrawalsSyncInfo: { chunkIndex: 300, fromBlock: 60 },
      })

      await syncHistory()

      expect(getEvmWithdrawals).toHaveBeenCalledExactlyOnceWith({
        address,
        chainId: hemiMainnet.id,
        fromBlock: 60,
        limit: 100,
        skip: 300,
      })
      expect(savedOf(saveHistory, 'sync-withdrawals')).toEqual([
        {
          chainId: mainnet.id,
          chunkIndex: 0,
          content: page(2, 75),
          fromBlock: 2001,
        },
      ])
    })

    it('keeps paging while the pages are full', async function () {
      vi.mocked(getEvmDeposits).mockResolvedValue([])
      vi.mocked(getEvmWithdrawals)
        .mockResolvedValueOnce(page(100, 75))
        .mockResolvedValueOnce(page(100, 80))
        .mockResolvedValueOnce(page(99, 85))
      const { saveHistory, syncHistory } = createSync()

      await syncHistory()

      expect(skipsOf(getEvmWithdrawals)).toEqual([0, 100, 200])
      expect(pagingOf(savedOf(saveHistory, 'sync-withdrawals'))).toEqual([
        { chunkIndex: 0, fromBlock: 60 },
        { chunkIndex: 100, fromBlock: 60 },
        { chunkIndex: 0, fromBlock: 2001 },
      ])
    })

    it('starts from block 0 on a chain without a minimum block', async function () {
      vi.mocked(getEvmDeposits).mockResolvedValue([])
      vi.mocked(getEvmWithdrawals).mockResolvedValue([])
      const { syncHistory } = createSync({
        withdrawalsSyncInfo: { chunkIndex: 0 },
      })

      await syncHistory()

      expect(getEvmWithdrawals).toHaveBeenCalledWith(
        expect.objectContaining({ fromBlock: 0 }),
      )
    })

    it('moves to the block of the last withdrawal past the skip cap', async function () {
      vi.mocked(getEvmDeposits).mockResolvedValue([])
      vi.mocked(getEvmWithdrawals)
        .mockResolvedValueOnce([...page(99, 75), ...page(1, 95)])
        .mockResolvedValueOnce([])
      const { syncHistory } = createSync({
        withdrawalsSyncInfo: { chunkIndex: 5000, fromBlock: 60 },
      })

      await syncHistory()

      expect(vi.mocked(getEvmWithdrawals).mock.calls[1][0]).toMatchObject({
        fromBlock: 95,
        skip: 0,
      })
    })
  })

  describe('syncHistory', function () {
    it('syncs both sides', async function () {
      vi.mocked(getEvmDeposits).mockResolvedValue(page(1, 70))
      vi.mocked(getEvmWithdrawals).mockResolvedValue(page(1, 75))
      const { saveHistory, syncHistory } = createSync()

      await expect(syncHistory()).resolves.toBeUndefined()

      expect(savedOf(saveHistory, 'sync-deposits')).toHaveLength(1)
      expect(savedOf(saveHistory, 'sync-withdrawals')).toHaveLength(1)
    })

    it('waits for the withdrawals before throwing the deposits error', async function () {
      const error = new Error('Deposits unavailable')
      vi.mocked(getEvmDeposits).mockRejectedValue(error)
      const pendingWithdrawals = Promise.withResolvers<[]>()
      vi.mocked(getEvmWithdrawals).mockReturnValue(pendingWithdrawals.promise)
      const { saveHistory, syncHistory } = createSync()

      let settled = false
      const result = syncHistory()
        .catch(reason => reason)
        .finally(function () {
          settled = true
        })

      await setImmediate()
      expect(settled).toBe(false)

      pendingWithdrawals.resolve([])
      expect(await result).toBe(error)
      expect(savedOf(saveHistory, 'sync-withdrawals')).toHaveLength(1)
    })
  })
})
