import { getWalletConnectUri } from 'components/connectWallets/utils/walletConnect'
import { deferConnector, isWalletSdkStarting } from 'utils/deferConnector'
import { describe, expect, it, vi } from 'vitest'
import { createConfig, createConnector, createStorage, http } from 'wagmi'
import { connect, disconnect, reconnect } from 'wagmi/actions'
import { mainnet } from 'wagmi/chains'
import { injected } from 'wagmi/connectors'

function createTestConfig(
  recentId?: string,
  items = new Map<string, string>(),
) {
  if (recentId) {
    items.set('wagmi.recentConnectorId', JSON.stringify(recentId))
  }
  const storage = createStorage({
    storage: {
      getItem: key => items.get(key) ?? null,
      removeItem: key => items.delete(key),
      setItem: (key, value) => items.set(key, value),
    },
  })

  function makeWallet(id: string) {
    const setup = vi.fn(async function () {})
    const getProvider = vi.fn(async () => ({ id }))
    const disconnectWallet = vi.fn(async function () {})
    const connectWallet = vi.fn(async () => ({
      accounts: ['0x0000000000000000000000000000000000000001'] as const,
      chainId: mainnet.id,
    }))
    const isAuthorized = vi.fn(async () => true)
    const wallet = createConnector(() => ({
      connect: connectWallet,
      disconnect: disconnectWallet,
      getAccounts: async () => [],
      getChainId: async () => mainnet.id,
      getProvider,
      id,
      isAuthorized,
      name: id,
      onAccountsChanged() {},
      onChainChanged() {},
      onDisconnect() {},
      setup,
      type: id,
    }))
    return {
      connectWallet,
      disconnectWallet,
      getProvider,
      isAuthorized,
      setup,
      wallet,
    }
  }

  const first = makeWallet('first')
  const second = makeWallet('second')
  const config = createConfig({
    chains: [mainnet],
    connectors: [
      deferConnector(() => first.wallet),
      deferConnector(() => second.wallet),
    ],
    multiInjectedProviderDiscovery: false,
    storage,
    transports: { [mainnet.id]: http() },
  })
  return { config, first, items, second, storage }
}

describe('deferConnector', function () {
  it.each([
    {
      event: 'accountsChanged',
      name: 'locks',
      payload: [],
      unlockedAccounts: [],
    },
    {
      event: 'disconnect',
      name: 'sends a temporary disconnect',
      payload: { code: 1013 },
      unlockedAccounts: ['0x0000000000000000000000000000000000000001'],
    },
  ])(
    'reconnects an injected wallet after it $name',
    async function ({ event, payload, unlockedAccounts }) {
      vi.stubGlobal('window', {})
      const account = '0x0000000000000000000000000000000000000001'
      const listeners = new Map<string, (value: unknown) => void>()
      let accounts = [account]
      const provider = {
        on: (name: string, listener: (value: unknown) => void) =>
          listeners.set(name, listener),
        removeListener: (name: string) => listeners.delete(name),
        request: async ({ method }: { method: string }) =>
          method === 'eth_chainId' ? '0x1' : accounts,
      }
      const items = new Map<string, string>()
      const makeConfig = () =>
        createConfig({
          chains: [mainnet],
          connectors: [
            deferConnector(() =>
              injected({
                target: { id: 'okx', name: 'OKX', provider: provider as never },
              }),
            ),
          ],
          multiInjectedProviderDiscovery: false,
          storage: createStorage({
            storage: {
              getItem: key => items.get(key) ?? null,
              removeItem: key => items.delete(key),
              setItem: (key, value) => items.set(key, value),
            },
          }),
          transports: { [mainnet.id]: http() },
        })
      const config = makeConfig()
      await connect(config, { connector: config.connectors[0]! })

      accounts = unlockedAccounts
      listeners.get(event)!(payload)
      await new Promise(resolve => setTimeout(resolve))

      accounts = [account]
      const reloaded = makeConfig()
      await reconnect(reloaded)
      expect(reloaded.state.status).toBe('connected')
      vi.unstubAllGlobals()
    },
  )

  it('reuses a started SDK after a disconnect', async function () {
    const { first } = createTestConfig()
    const factory = vi.fn(() => first.wallet)
    const config = createConfig({
      chains: [mainnet],
      connectors: [deferConnector(factory)],
      multiInjectedProviderDiscovery: false,
      transports: { [mainnet.id]: http() },
    })
    const connector = config.connectors[0]!
    await connector.connect()
    await connector.disconnect()
    await connector.connect()
    expect(factory).toHaveBeenCalledOnce()
    expect(first.setup).toHaveBeenCalledOnce()
  })

  it('reports no startup once the provider has loaded', async function () {
    const { config } = createTestConfig()
    const connector = config.connectors[0]!
    await connector.connect()
    await connector.getProvider()
    const onMessage = vi.fn()
    connector.emitter.on('message', onMessage)
    await connector.getProvider()
    expect(onMessage).not.toHaveBeenCalled()
  })

  it('does not start wallets during setup or an unused provider probe', async function () {
    const { config, first, items, second } = createTestConfig()
    const before = new Map(items)
    await Promise.all(
      config.connectors.map(connector => connector.getProvider()),
    )
    expect(first.setup).not.toHaveBeenCalled()
    expect(second.setup).not.toHaveBeenCalled()
    expect(first.getProvider).not.toHaveBeenCalled()
    expect(second.getProvider).not.toHaveBeenCalled()
    expect(items).toEqual(before)
  })

  it('starts only the selected wallet', async function () {
    const { config, first, second } = createTestConfig()
    await connect(config, { connector: config.connectors[0]! })
    expect(first.setup).toHaveBeenCalledOnce()
    expect(first.connectWallet).toHaveBeenCalledOnce()
    expect(second.setup).not.toHaveBeenCalled()
    expect(second.getProvider).not.toHaveBeenCalled()
  })

  it('reconnects only the last wallet and does not reconnect after disconnect', async function () {
    const { config, first, second, storage } = createTestConfig('first')
    await reconnect(config)
    expect(first.setup).toHaveBeenCalledOnce()
    expect(first.connectWallet).toHaveBeenCalledExactlyOnceWith({
      isReconnecting: true,
    })
    expect(second.setup).not.toHaveBeenCalled()
    await disconnect(config)
    expect(await storage.getItem('recentConnectorId')).toBeNull()
    await reconnect(config)
    expect(first.connectWallet).toHaveBeenCalledExactlyOnceWith({
      isReconnecting: true,
    })
    expect(first.setup).toHaveBeenCalledOnce()
  })

  it('keeps the last wallet after a failed reconnect', async function () {
    const { config, first, storage } = createTestConfig('first')
    first.connectWallet.mockRejectedValueOnce(new Error('reconnect failed'))
    await reconnect(config)
    expect(await storage.getItem('recentConnectorId')).toBe('first')
  })

  it('cancels a connection while the SDK is starting', async function () {
    const { config, first } = createTestConfig()
    let finishSetup: VoidFunction = () => undefined
    first.setup.mockImplementationOnce(
      () =>
        new Promise(function (resolve) {
          finishSetup = resolve
        }),
    )
    const connector = config.connectors[0]!
    const connecting = connector.connect()
    expect(isWalletSdkStarting(connector.uid)).toBe(true)
    await connector.disconnect()
    expect(first.disconnectWallet).not.toHaveBeenCalled()
    finishSetup()
    await expect(connecting).rejects.toThrow('Wallet connection was cancelled')
    expect(first.connectWallet).not.toHaveBeenCalled()
    expect(isWalletSdkStarting(connector.uid)).toBe(false)
  })

  it('clears the last wallet when disconnecting after startup fails', async function () {
    const { config, first, storage } = createTestConfig('first')
    let failSetup: (error: Error) => void = () => undefined
    first.setup.mockImplementationOnce(
      () =>
        new Promise(function (_resolve, reject) {
          failSetup = reject
        }),
    )
    const connector = config.connectors[0]!
    const connecting = connector.connect()
    await connector.disconnect()
    failSetup(new Error('SDK failed'))
    await expect(connecting).rejects.toThrow('SDK failed')
    expect(await storage.getItem('recentConnectorId')).toBeNull()
  })

  it('clears an unauthorized recent wallet and skips it on the next load', async function () {
    const { config, first, items, storage } = createTestConfig('first')
    first.isAuthorized.mockResolvedValueOnce(false)
    await reconnect(config)
    expect(await storage.getItem('recentConnectorId')).toBeNull()
    expect(first.connectWallet).not.toHaveBeenCalled()
    const next = createTestConfig(undefined, items)
    await reconnect(next.config)
    expect(next.first.setup).not.toHaveBeenCalled()
  })

  it('clears the recent wallet on a wallet-side disconnect', async function () {
    const { config, storage } = createTestConfig('first')
    await reconnect(config)
    config.connectors[0]!.onDisconnect()
    await vi.waitFor(async () =>
      expect(await storage.getItem('recentConnectorId')).toBeNull(),
    )
  })

  it('keeps the recent wallet if authorization fails because its provider failed', async function () {
    const { config, first, storage } = createTestConfig('first')
    first.getProvider
      .mockResolvedValueOnce({ id: 'first' })
      .mockRejectedValueOnce(new Error('provider failed'))
    first.isAuthorized.mockImplementationOnce(async function () {
      try {
        await this.getProvider()
        return true
      } catch {
        return false
      }
    })
    await reconnect(config)
    expect(await storage.getItem('recentConnectorId')).toBe('first')
  })

  it('recreates a failed provider before retrying the QR connection', async function () {
    let attempts = 0
    const factory = vi.fn(function () {
      let providerPromise: Promise<object> | undefined
      return createConnector(config => ({
        async connect() {
          await this.getProvider()
          config.emitter.emit('message', {
            data: 'wc:retry',
            type: 'display_uri',
          })
          return {
            accounts: ['0x0000000000000000000000000000000000000001'] as const,
            chainId: mainnet.id,
          }
        },
        async disconnect() {},
        getAccounts: async () => [],
        getChainId: async () => mainnet.id,
        async getProvider() {
          providerPromise ??=
            ++attempts === 1
              ? Promise.reject(new Error('SDK download failed'))
              : Promise.resolve({})
          return providerPromise
        },
        id: 'walletConnect',
        isAuthorized: async () => false,
        name: 'WalletConnect',
        onAccountsChanged() {},
        onChainChanged() {},
        onDisconnect() {},
        async setup() {
          await this.getProvider().catch(() => undefined)
        },
        type: 'walletConnect',
      }))
    })
    const config = createConfig({
      chains: [mainnet],
      connectors: [deferConnector(factory)],
      multiInjectedProviderDiscovery: false,
      transports: { [mainnet.id]: http() },
    })
    const connector = config.connectors[0]!
    await expect(connect(config, { connector })).rejects.toThrow(
      'SDK download failed',
    )
    await expect(
      getWalletConnectUri(connector, () => connect(config, { connector })),
    ).resolves.toBe('wc:retry')
    expect(factory).toHaveBeenCalledTimes(2)
  })

  it('prevents a popup when a cancelled provider download later finishes', async function () {
    let finishProvider: (provider: object) => void = () => undefined
    const popup = vi.fn()
    const providerStarted = vi.fn()
    const connectorFactory = () =>
      createConnector(() => ({
        async connect() {
          await this.getProvider()
          popup()
          return {
            accounts: ['0x0000000000000000000000000000000000000001'] as const,
            chainId: mainnet.id,
          }
        },
        async disconnect() {},
        getAccounts: async () => [],
        getChainId: async () => mainnet.id,
        getProvider: () =>
          new Promise<object>(function (resolve) {
            providerStarted()
            finishProvider = resolve
          }),
        id: 'coinbaseWalletSDK',
        isAuthorized: async () => true,
        name: 'Coinbase Wallet',
        onAccountsChanged() {},
        onChainChanged() {},
        onDisconnect() {},
        type: 'coinjected',
      }))
    const config = createConfig({
      chains: [mainnet],
      connectors: [deferConnector(connectorFactory)],
      multiInjectedProviderDiscovery: false,
      transports: { [mainnet.id]: http() },
    })
    const connector = config.connectors[0]!
    const connecting = connector.connect()
    await vi.waitFor(() => expect(providerStarted).toHaveBeenCalledOnce())
    await connector.disconnect()
    finishProvider({})
    await expect(connecting).rejects.toThrow('Wallet connection was cancelled')
    expect(popup).not.toHaveBeenCalled()
  })

  it('does not complete a cancelled connection when approval arrives late', async function () {
    const { config, first } = createTestConfig()
    let approve: (value: {
      accounts: readonly [`0x${string}`]
      chainId: number
    }) => void = () => undefined
    first.connectWallet.mockImplementationOnce(
      () =>
        new Promise(function (resolve) {
          approve = resolve
        }),
    )
    const connector = config.connectors[0]!
    const connecting = connector.connect()
    await vi.waitFor(() => expect(first.connectWallet).toHaveBeenCalledOnce())
    await connector.disconnect()
    approve({
      accounts: ['0x0000000000000000000000000000000000000001'],
      chainId: mainnet.id,
    })
    await expect(connecting).rejects.toThrow('Wallet connection was cancelled')
    expect(first.disconnectWallet).toHaveBeenCalledTimes(2)
  })

  it('ignores a connection reported by the provider after a cancel', async function () {
    let reportConnection = () => undefined
    const wallet = createConnector(config => ({
      async connect() {
        await this.getProvider()
        return new Promise(() => undefined)
      },
      async disconnect() {
        const onConnect = this.onConnect.bind(this)
        reportConnection = () => onConnect({ chainId: '0x1' })
      },
      getAccounts: async () => [],
      getChainId: async () => mainnet.id,
      getProvider: async () => ({}),
      id: 'walletConnect',
      isAuthorized: async () => true,
      name: 'WalletConnect',
      onAccountsChanged() {},
      onChainChanged() {},
      onConnect() {
        config.emitter.emit('connect', {
          accounts: ['0x0000000000000000000000000000000000000001'],
          chainId: mainnet.id,
        })
      },
      onDisconnect() {},
      type: 'walletConnect',
    }))
    const config = createConfig({
      chains: [mainnet],
      connectors: [deferConnector(() => wallet)],
      multiInjectedProviderDiscovery: false,
      transports: { [mainnet.id]: http() },
    })
    const connector = config.connectors[0]!
    connector.connect()
    await new Promise(resolve => setTimeout(resolve))
    await connector.disconnect()
    reportConnection()
    expect(config.state.status).toBe('disconnected')
  })

  it('keeps the session when a loaded provider rejects a network switch', async function () {
    const { config, first } = createTestConfig()
    first.getProvider.mockImplementation(async function (parameters) {
      if (parameters?.chainId) {
        throw new Error('User rejected')
      }
      return { id: 'first' }
    })
    const connector = config.connectors[0]!
    await connect(config, { connector })
    await connector.getProvider()
    await expect(connector.getProvider({ chainId: 1 })).rejects.toThrow(
      'User rejected',
    )
    await disconnect(config)
    expect(first.disconnectWallet).toHaveBeenCalledOnce()
  })
})
