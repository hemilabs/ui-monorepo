import { getWalletConnectUri } from 'components/connectWallets/utils/walletConnect'
import { describe, expect, it } from 'vitest'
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
  it('returns a URI that the wallet reports while connecting', async function () {
    const connector = createTestConnector()
    const { emitter } = connector
    const uri = getWalletConnectUri(connector, async function () {
      emitter.emit('message', { data: 'wc:test', type: 'display_uri' })
      await new Promise(() => undefined)
    })
    await expect(uri).resolves.toBe('wc:test')
  })

  it('stops waiting and removes the listener when connecting fails', async function () {
    const connector = createTestConnector()
    const { emitter } = connector
    const error = new Error('connection failed')
    const uri = getWalletConnectUri(connector, () => Promise.reject(error))
    await expect(uri).rejects.toThrow(error)
    expect(emitter.listenerCount('message')).toBe(0)
  })
})
