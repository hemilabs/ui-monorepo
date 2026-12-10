import { setImmediate } from 'node:timers/promises'
import { getVaultHistoricVaultIndexes } from 'utils/hemiClientExtraActions'
import {
  getBtcWithdrawals,
  getEvmDeposits,
  getEvmWithdrawals,
  getLastIndexedBlock,
} from 'utils/subgraph'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { log } = vi.hoisted(() => ({ log: vi.fn() }))

vi.mock('debug', () => ({ default: () => log }))
vi.mock('utils/chain', () => ({
  findChainById: id => ({ id }),
}))
vi.mock('utils/chainClients', () => ({
  getPublicClient: () => ({}),
}))
vi.mock('utils/hemiClientExtraActions', () => ({
  getVaultHistoricVaultIndexes: vi.fn(),
}))
vi.mock('utils/subgraph', () => ({
  getBtcDepositInfo: vi.fn(),
  getBtcWithdrawals: vi.fn(),
  getEvmDeposits: vi.fn(),
  getEvmWithdrawals: vi.fn(),
  getLastIndexedBlock: vi.fn(),
}))

beforeEach(function () {
  vi.resetModules()
  vi.mocked(getLastIndexedBlock).mockResolvedValue(100)
})

afterEach(function () {
  vi.unstubAllGlobals()
})

describe('history worker', function () {
  it.for([
    { chainId: 1, name: 'EVM' },
    { chainId: 'livenet', name: 'Bitcoin' },
  ])(
    'saves delayed $name withdrawals before reporting a deposit sync failure',
    async function ({ chainId }) {
      const error = new Error('Deposit source unavailable')
      const pendingWithdrawals = Promise.withResolvers<[]>()
      vi.mocked(getEvmDeposits).mockRejectedValue(error)
      vi.mocked(getVaultHistoricVaultIndexes).mockRejectedValue(error)
      vi.mocked(getEvmWithdrawals).mockReturnValue(pendingWithdrawals.promise)
      vi.mocked(getBtcWithdrawals).mockReturnValue(pendingWithdrawals.promise)

      const worker = { onmessage: vi.fn(), postMessage: vi.fn() }
      vi.stubGlobal('self', worker)
      await import('../../workers/history')

      worker.onmessage({
        data: {
          address: '0x1234567890123456789012345678901234567890',
          depositsSyncInfo: { chunkIndex: 0, fromBlock: 0 },
          l1ChainId: chainId,
          l2ChainId: 43111,
          type: 'start',
          withdrawalsSyncInfo: { chunkIndex: 0, fromBlock: 0 },
        },
      })
      await setImmediate()

      expect(
        chainId === 1 ? getEvmDeposits : getVaultHistoricVaultIndexes,
      ).toHaveBeenCalledOnce()
      expect(
        chainId === 1 ? getEvmWithdrawals : getBtcWithdrawals,
      ).toHaveBeenCalledOnce()
      expect(worker.postMessage).not.toHaveBeenCalled()

      pendingWithdrawals.resolve([])
      await vi.waitFor(() =>
        expect(worker.postMessage.mock.calls).toEqual([
          [
            {
              payload: {
                chainId,
                chunkIndex: 0,
                content: [],
                fromBlock: 101,
              },
              type: 'sync-withdrawals',
            },
          ],
          [{ payload: { chainId }, type: 'sync-error' }],
        ]),
      )
      expect(log).toHaveBeenCalledWith(
        'History sync failed for chain %s: %O',
        chainId,
        error,
      )
    },
  )
})
