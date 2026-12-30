import { useEvmWalletConnect } from 'components/connectWallets/hooks/useEvmWalletConnect'
import { describe, expect, it, vi } from 'vitest'
import { renderHook } from 'vitest-browser-react'

const walletConnect = vi.hoisted(() => ({
  emitter: { off: vi.fn(), on: vi.fn() },
  id: 'walletConnect',
}))
const connectAsync = vi.hoisted(() => vi.fn())
const startWalletSdk = vi.hoisted(() => vi.fn())
const okx = { id: 'okx', installed: false, name: 'OKX Wallet' }

vi.mock('react-device-detect', () => ({ isMobile: true }))
vi.mock('utils/deferConnector', () => ({ startWalletSdk }))
vi.mock('wagmi', () => ({
  useConnect: () => ({ connectAsync, connectors: [walletConnect] }),
  useConnections: () => [],
  useDisconnect: () => ({ disconnectAsync: vi.fn() }),
}))

describe('useEvmWalletConnect', function () {
  it('stops waiting for a mobile deep link when connection fails', async function () {
    connectAsync.mockRejectedValueOnce(new Error('SDK failed'))
    const { result } = await renderHook(() => useEvmWalletConnect())
    await expect(result.current.handleConnect(okx)).resolves.toBe(true)
    expect(walletConnect.emitter.on).toHaveBeenCalledOnce()
    expect(walletConnect.emitter.off).toHaveBeenCalledOnce()
  })

  it.each([
    ['a wallet', { ...okx, connector: { id: 'okx', type: 'okx' } }],
    ['a mobile deep link', okx],
  ])(
    'does not open %s if the user leaves while its SDK is loading',
    async function (_, wallet) {
      const sdkLoad = Promise.withResolvers<void>()
      startWalletSdk.mockReturnValueOnce(sdkLoad.promise)
      const { result, unmount } = await renderHook(() => useEvmWalletConnect())
      const connecting = result.current.handleConnect(wallet)
      await unmount()
      sdkLoad.resolve()
      await expect(connecting).resolves.toBe(false)
      expect(startWalletSdk).toHaveBeenCalledOnce()
      expect(connectAsync).not.toHaveBeenCalled()
    },
  )

  it('opens the wallet once its SDK has loaded', async function () {
    const connector = { id: 'okx', type: 'okx' }
    const sdkLoad = Promise.withResolvers<void>()
    startWalletSdk.mockReturnValueOnce(sdkLoad.promise)
    const { result } = await renderHook(() => useEvmWalletConnect())
    const connecting = result.current.handleConnect({ ...okx, connector })
    await expect.poll(() => result.current.isStarting).toBe(true)
    expect(connectAsync).not.toHaveBeenCalled()
    sdkLoad.resolve()
    await connecting
    expect(connectAsync).toHaveBeenCalledExactlyOnceWith({ connector })
    await expect.poll(() => result.current.isStarting).toBe(false)
  })
})
