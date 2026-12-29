import { getWalletConnectUri } from 'components/connectWallets/utils/walletConnect'
import { describe, expect, it, vi } from 'vitest'
import { createConfig, createConnector, http } from 'wagmi'
import { mainnet } from 'wagmi/chains'

function createTestConnector() {
  const config = createConfig({
    chains: [mainnet],
    connectors: [
      createConnector(() => ({
        id: 'walletConnect',
        name: 'WalletConnect',
        type: 'walletConnect',
      })),
    ],
    multiInjectedProviderDiscovery: false,
    transports: { [mainnet.id]: http() },
  })
  return config.connectors[0]!
}

describe('getWalletConnectUri', function () {
  it('listens before connecting and removes the listener after receiving a URI', async function () {
    const connector = createTestConnector()
    const { emitter } = connector
    const uri = getWalletConnectUri(connector, async function () {
      emitter.emit('message', { data: 'wc:test', type: 'display_uri' })
      await new Promise(() => undefined)
    })
    await expect(uri).resolves.toBe('wc:test')
    expect(emitter.listenerCount('message')).toBe(0)
  })

  it('stops waiting and removes the listener when connecting fails', async function () {
    const connector = createTestConnector()
    const { emitter } = connector
    const error = new Error('connection failed')
    const uri = getWalletConnectUri(connector, () => Promise.reject(error))
    await expect(uri).rejects.toThrow(error)
    expect(emitter.listenerCount('message')).toBe(0)
  })

  it('removes the listener if connecting throws synchronously', async function () {
    const connector = createTestConnector()
    const uri = getWalletConnectUri(connector, function () {
      throw new Error('connection failed')
    })
    await expect(uri).rejects.toThrow('connection failed')
    expect(connector.emitter.listenerCount('message')).toBe(0)
  })

  it('removes the listener on cancellation', async function () {
    const connector = createTestConnector()
    const { emitter } = connector
    const controller = new AbortController()
    const connect = vi.fn(() => new Promise(() => undefined))
    const uri = getWalletConnectUri(connector, connect, controller.signal)
    controller.abort()
    await expect(uri).resolves.toBe('')
    expect(emitter.listenerCount('message')).toBe(0)
  })
})
