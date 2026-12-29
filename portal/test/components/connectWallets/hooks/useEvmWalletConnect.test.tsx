import { useEvmWalletConnect } from 'components/connectWallets/hooks/useEvmWalletConnect'
import { describe, expect, it, vi } from 'vitest'
import { renderHook } from 'vitest-browser-react'

const walletConnect = vi.hoisted(() => ({
  emitter: { off: vi.fn(), on: vi.fn() },
  id: 'walletConnect',
}))
const connectAsync = vi.hoisted(() => vi.fn())

vi.mock('react-device-detect', () => ({ isMobile: true }))
vi.mock('wagmi', () => ({
  useConnect: () => ({ connectAsync, connectors: [walletConnect] }),
  useConnections: () => [],
  useDisconnect: () => ({ disconnectAsync: vi.fn() }),
}))

describe('useEvmWalletConnect', function () {
  it('stops waiting for a mobile deep link when connection fails', async function () {
    connectAsync.mockRejectedValueOnce(new Error('SDK failed'))
    const { result } = await renderHook(() => useEvmWalletConnect())
    await expect(
      result.current.handleConnect({
        id: 'okx',
        installed: false,
        name: 'OKX Wallet',
      }),
    ).resolves.toBe(true)
    expect(walletConnect.emitter.on).toHaveBeenCalledOnce()
    expect(walletConnect.emitter.off).toHaveBeenCalledOnce()
  })
})
