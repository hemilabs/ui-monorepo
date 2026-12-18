import { SyncHistoryWorkers } from 'components/syncHistoryWorkers'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const address = '0x1234567890123456789012345678901234567890'
const otherAddress = '0x0987654321098765432109876543210987654321'

const { postMessage, useTunnelHistory } = vi.hoisted(() => ({
  postMessage: vi.fn(),
  useTunnelHistory: vi.fn(),
}))

vi.mock('hooks/useHemi', () => ({ useHemi: () => ({ id: 43111 }) }))
vi.mock('hooks/useNetworks', () => ({
  useNetworks: () => ({ remoteNetworks: [{ id: 1 }] }),
}))
vi.mock('hooks/useTunnelHistory', () => ({ useTunnelHistory }))
vi.mock('wagmi', () => ({
  useAccount: () => ({ address, isConnected: true }),
}))

afterEach(function () {
  vi.unstubAllGlobals()
})

const chain = { chainId: 1, chunkIndex: 0, content: [], fromBlock: 0 }

const renderWorkers = function (historyAddress: string) {
  vi.stubGlobal(
    'Worker',
    vi.fn(
      class {
        addEventListener = vi.fn()
        postMessage = postMessage
        removeEventListener = vi.fn()
        terminate = vi.fn()
      },
    ),
  )
  useTunnelHistory.mockReturnValue({
    dispatch: vi.fn(),
    history: {
      address: historyAddress,
      deposits: [{ ...chain, status: 'syncing' }],
      status: 'syncing',
      withdrawals: [{ ...chain, status: 'syncing' }],
    },
    syncStatus: 'syncing',
  })
  return render(<SyncHistoryWorkers />)
}

describe('SyncHistoryWorkers', function () {
  it('starts syncing the history restored for the connected account', async function () {
    await renderWorkers(address)

    await expect
      .poll(() => postMessage)
      .toHaveBeenCalledWith(expect.objectContaining({ address, type: 'start' }))
  })

  it('does not sync a history restored for another account', async function () {
    await renderWorkers(otherAddress)

    await new Promise(resolve => setTimeout(resolve, 100))
    expect(postMessage).not.toHaveBeenCalled()
  })
})
