import { watchEvmDeposit } from 'utils/watch/evmDeposits'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('utils/watch/evmDeposits', () => ({
  watchEvmDeposit: vi.fn(),
}))

afterEach(function () {
  vi.unstubAllGlobals()
})

describe('watchEvmDeposits worker', function () {
  it('acknowledges a failed poll so the next request can retry', async function () {
    const worker = { onmessage: vi.fn(), postMessage: vi.fn() }
    vi.stubGlobal('self', worker)
    vi.mocked(watchEvmDeposit)
      .mockRejectedValueOnce(new Error('RPC unavailable'))
      .mockResolvedValueOnce({ timestamp: 123 })

    await import('../../workers/watchEvmDeposits')

    const deposit = { l1ChainId: 1, transactionHash: '0x1234' }
    const message = { data: { deposit, type: 'watch-evm-deposit' } }
    worker.onmessage(message)

    await vi.waitFor(() =>
      expect(worker.postMessage).toHaveBeenCalledExactlyOnceWith({
        type: 'update-evm-deposit-1-0x1234',
        updates: {},
      }),
    )

    worker.onmessage(message)

    await vi.waitFor(() =>
      expect(worker.postMessage).toHaveBeenLastCalledWith({
        type: 'update-evm-deposit-1-0x1234',
        updates: { timestamp: 123 },
      }),
    )
    expect(watchEvmDeposit).toHaveBeenCalledTimes(2)
  })
})
