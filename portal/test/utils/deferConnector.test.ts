import { deferConnector } from 'utils/deferConnector'
import { describe, expect, it, vi } from 'vitest'
import { createConfig, createConnector, createStorage, http } from 'wagmi'
import { connect, disconnect, reconnect } from 'wagmi/actions'
import { mainnet } from 'wagmi/chains'

const account = '0x0000000000000000000000000000000000000001'

function createWallet(id: string, type = id) {
  const sdk = {
    connect: vi.fn(async () => ({ accounts: [account], chainId: mainnet.id })),
    disconnect: vi.fn(async () => undefined),
    getProvider: vi.fn(async () => ({ id })),
    setup: vi.fn(async () => undefined),
  }
  const factory = vi.fn(() =>
    createConnector(() => ({
      ...sdk,
      getAccounts: async () => [account],
      getChainId: async () => mainnet.id,
      id,
      isAuthorized: async () => true,
      name: id,
      onAccountsChanged() {},
      onChainChanged() {},
      onDisconnect() {},
      type,
    })),
  )
  return { factory, sdk }
}

// Configs sharing the same items behave like page loads in the same browser
async function loadPage(
  wallets: ReturnType<typeof createWallet>[],
  items = new Map<string, string>(),
) {
  const config = createConfig({
    chains: [mainnet],
    connectors: wallets.map(({ factory }) => deferConnector(factory)),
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
  // wagmi restores its store asynchronously
  await new Promise(resolve => setTimeout(resolve))
  return config
}

const hasStarted = ({ sdk }: ReturnType<typeof createWallet>) =>
  sdk.setup.mock.calls.length + sdk.getProvider.mock.calls.length > 0

describe('deferConnector', function () {
  it('starts no SDK on a first visit', async function () {
    const wallet = createWallet('first')
    await reconnect(await loadPage([wallet]))
    expect(hasStarted(wallet)).toBe(false)
  })

  it('starts only the SDK of the chosen wallet', async function () {
    const [first, second] = [createWallet('first'), createWallet('second')]
    const config = await loadPage([first, second])
    await connect(config, { connector: config.connectors[0]! })
    expect(first.sdk.setup).toHaveBeenCalledOnce()
    expect(hasStarted(second)).toBe(false)
  })

  it('starts only the SDK of a stored connection when the page reloads', async function () {
    const items = new Map<string, string>()
    const before = await loadPage([createWallet('first')], items)
    await connect(before, { connector: before.connectors[0]! })

    const [first, second] = [createWallet('first'), createWallet('second')]
    const after = await loadPage([first, second], items)
    await reconnect(after)
    expect(after.state.status).toBe('connected')
    expect(first.sdk.setup).toHaveBeenCalledOnce()
    expect(hasStarted(second)).toBe(false)
  })

  it('starts no SDK on a reload after the user disconnects', async function () {
    const items = new Map<string, string>()
    const before = await loadPage([createWallet('first')], items)
    await connect(before, { connector: before.connectors[0]! })
    await disconnect(before)

    const wallet = createWallet('first')
    await reconnect(await loadPage([wallet], items))
    expect(hasStarted(wallet)).toBe(false)
  })

  it('retries a stored connection on the next load if its SDK fails to start', async function () {
    const items = new Map<string, string>()
    const before = await loadPage([createWallet('first')], items)
    await connect(before, { connector: before.connectors[0]! })

    const failed = createWallet('first')
    failed.sdk.getProvider.mockRejectedValue(new Error('SDK failed'))
    const failing = await loadPage([failed], items)
    await reconnect(failing)
    expect(failing.state.status).toBe('disconnected')

    const after = await loadPage([createWallet('first')], items)
    await reconnect(after)
    expect(after.state.status).toBe('connected')
    await disconnect(after)

    const wallet = createWallet('first')
    await reconnect(await loadPage([wallet], items))
    expect(hasStarted(wallet)).toBe(false)
  })

  it('does not retry a failed wallet after the user connects another one', async function () {
    const items = new Map<string, string>()
    const before = await loadPage([createWallet('first')], items)
    await connect(before, { connector: before.connectors[0]! })

    const failed = createWallet('first')
    failed.sdk.getProvider.mockRejectedValue(new Error('SDK failed'))
    const failing = await loadPage([failed, createWallet('second')], items)
    await reconnect(failing)
    await connect(failing, { connector: failing.connectors[1]! })

    const [first, second] = [createWallet('first'), createWallet('second')]
    await reconnect(await loadPage([first, second], items))
    expect(hasStarted(first)).toBe(false)
    expect(hasStarted(second)).toBe(true)
  })

  it('leaves injected wallets as they are', async function () {
    const wallet = createWallet('okx', 'injected')
    await reconnect(await loadPage([wallet]))
    expect(wallet.sdk.connect).toHaveBeenCalledOnce()
  })

  it('uses a new connector to retry after the SDK fails to start', async function () {
    const failed = createWallet('first')
    failed.sdk.getProvider.mockRejectedValue(new Error('SDK failed'))
    const working = createWallet('first')
    const factory = vi
      .fn(working.factory)
      .mockImplementationOnce(failed.factory)
    const config = await loadPage([{ factory, sdk: working.sdk }])
    const connector = config.connectors[0]!
    await expect(connect(config, { connector })).rejects.toThrow('SDK failed')
    await connect(config, { connector })
    expect(config.state.status).toBe('connected')
  })

  it('drops an attempt that a newer one replaces while the SDK is loading', async function () {
    const wallet = createWallet('first')
    const sdkLoad = Promise.withResolvers<{ id: string }>()
    wallet.sdk.getProvider.mockReturnValueOnce(sdkLoad.promise)
    const connector = (await loadPage([wallet])).connectors[0]!
    const replaced = connector.connect()
    const current = connector.connect()
    sdkLoad.resolve({ id: 'first' })
    await expect(replaced).rejects.toThrow('Wallet connection was cancelled')
    await expect(current).resolves.toMatchObject({ accounts: [account] })
    expect(wallet.sdk.connect).toHaveBeenCalledOnce()
  })

  it('does not open a wallet that the user left while its SDK was loading', async function () {
    const wallet = createWallet('first')
    const sdkLoad = Promise.withResolvers<{ id: string }>()
    wallet.sdk.getProvider.mockReturnValueOnce(sdkLoad.promise)
    const connector = (await loadPage([wallet])).connectors[0]!
    const left = connector.connect()
    await connector.disconnect()
    sdkLoad.resolve({ id: 'first' })
    await expect(left).rejects.toThrow('Wallet connection was cancelled')
    expect(wallet.sdk.connect).not.toHaveBeenCalled()
  })

  it('keeps a connected wallet usable when its SDK fails to disconnect', async function () {
    const wallet = createWallet('first')
    wallet.sdk.disconnect.mockRejectedValue(new Error('relay is down'))
    const config = await loadPage([wallet])
    const connector = config.connectors[0]!
    await connect(config, { connector })
    await expect(disconnect(config)).rejects.toThrow('relay is down')
    expect(config.state.status).toBe('connected')
    await expect(connector.getProvider()).resolves.toEqual({ id: 'first' })
  })
})
