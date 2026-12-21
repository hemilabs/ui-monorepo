import { SyncHistoryWorkers } from 'components/syncHistoryWorkers'
import { TunnelHistoryProvider } from 'context/tunnelHistoryContext'
import { getTunnelHistoryDepositStorageKey } from 'context/tunnelHistoryContext/utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const chainId = 1
const l2ChainId = 43111
const firstAddress = '0x1234567890123456789012345678901234567890'
const secondAddress = '0x0987654321098765432109876543210987654321'
const firstKey = getTunnelHistoryDepositStorageKey(
  chainId,
  l2ChainId,
  firstAddress,
)
const secondKey = getTunnelHistoryDepositStorageKey(
  chainId,
  l2ChainId,
  secondAddress,
)

const { account, postMessage } = vi.hoisted(() => ({
  account: {
    address: '0x1234567890123456789012345678901234567890',
    isConnected: true,
  },
  postMessage: vi.fn(),
}))

vi.mock('hooks/useHemi', () => ({ useHemi: () => ({ id: 43111 }) }))
vi.mock('hooks/useNetworks', () => ({
  useNetworks: () => ({ remoteNetworks: [{ id: 1 }] }),
}))
vi.mock('hooks/useNetworkType', () => ({
  useNetworkType: () => ['mainnet'],
}))
vi.mock('hooks/usePollHistory', () => ({ usePollHistory: vi.fn() }))
vi.mock('wagmi', () => ({ useAccount: () => account }))

afterEach(function () {
  account.address = firstAddress
  localStorage.removeItem(firstKey)
  localStorage.removeItem(secondKey)
  vi.unstubAllGlobals()
})

const seedDeposits = (key: string, fromBlock: number) =>
  localStorage.setItem(
    key,
    JSON.stringify({ chunkIndex: 0, content: [], fromBlock }),
  )

const startedFrom = (address: string) =>
  postMessage.mock.calls
    .map(([message]) => message)
    .filter(message => message.type === 'start' && message.address === address)
    .map(message => message.depositsSyncInfo.fromBlock)

const Tunnel = () => (
  <TunnelHistoryProvider>
    <SyncHistoryWorkers />
  </TunnelHistoryProvider>
)

describe('switching accounts', function () {
  it('starts the new account sync from its own progress', async function () {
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
    seedDeposits(firstKey, 200)
    seedDeposits(secondKey, 100)

    const screen = await render(<Tunnel />)
    await expect.poll(() => startedFrom(firstAddress)).toEqual([200])

    account.address = secondAddress
    await screen.rerender(<Tunnel />)

    await expect.poll(() => startedFrom(secondAddress)).toContain(100)
    expect(startedFrom(secondAddress)).not.toContain(200)
  })
})
