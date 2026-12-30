import { captureException } from '@sentry/react'
import { type CreateConnectorFn } from 'wagmi'

const startingConnectors = new Set<string>()

export const isWalletSdkStarting = (uid: string) => startingConnectors.has(uid)

type Instance = {
  active: boolean
  cancellations: number
  connector: ReturnType<CreateConnectorFn>
  error?: unknown
  providerLoaded: boolean
  ready: boolean
  // Disconnected by the user, so it must not offer its provider to reconnect
  released: boolean
  setupPromise?: Promise<void>
  startupCount: number
}

export const deferConnector = (createConnector: () => CreateConnectorFn) =>
  function (config) {
    const first = createConnector()(config)
    // Injected wallets have no SDK to defer. Wrapping them would also forget the
    // recent wallet when it is locked, so they could not reconnect.
    if (first.type === 'injected') {
      return first
    }

    let current: Instance | undefined

    async function clearRecent() {
      if ((await config.storage?.getItem('recentConnectorId')) === first.id) {
        await config.storage?.removeItem('recentConnectorId')
      }
    }

    function invalidate(instance: Instance, error?: unknown) {
      instance.active = false
      instance.error = error
      if (current === instance) {
        current = undefined
      }
      if (instance.startupCount > 0) {
        startingConnectors.delete(config.emitter.uid)
        config.emitter.emit('message', { type: 'wallet_sdk_ready' })
      }
    }

    async function trackStartup<T>(
      instance: Instance,
      operation: () => Promise<T>,
    ) {
      if (instance.startupCount++ === 0 && instance.active) {
        startingConnectors.add(config.emitter.uid)
        config.emitter.emit('message', { type: 'wallet_sdk_starting' })
      }
      try {
        return await operation()
      } finally {
        instance.startupCount -= 1
        if (instance.startupCount === 0 && instance.active) {
          startingConnectors.delete(config.emitter.uid)
          config.emitter.emit('message', { type: 'wallet_sdk_ready' })
        }
      }
    }

    function ensureActive(instance: Instance) {
      if (!instance.active) {
        throw instance.error ?? new Error('Wallet connection was cancelled')
      }
    }

    function makeInstance(connector = createConnector()(config)) {
      const instance: Instance = {
        active: true,
        cancellations: 0,
        connector,
        providerLoaded: false,
        ready: false,
        released: false,
        startupCount: 0,
      }
      const getProvider = connector.getProvider.bind(connector)
      const onDisconnect = connector.onDisconnect.bind(connector)
      connector.onDisconnect = function (reason) {
        if (instance.active) {
          clearRecent().catch(captureException)
          onDisconnect(reason)
        }
      }
      // The provider also reports approvals that arrive after a disconnect
      const { onConnect } = connector
      if (onConnect) {
        connector.onConnect = function (connectInfo) {
          if (instance.active && !instance.released) {
            onConnect.call(connector, connectInfo)
          }
        }
      }
      connector.getProvider = async function (parameters) {
        if (!instance.providerLoaded) {
          try {
            await trackStartup(instance, () => getProvider())
            ensureActive(instance)
            instance.providerLoaded = true
          } catch (error) {
            if (instance.active) {
              invalidate(instance, error)
            }
            throw error
          }
        }
        // A loaded provider also rejects when the user declines a network
        // switch. The session is still valid, so the instance is kept.
        const provider = await getProvider(parameters)
        ensureActive(instance)
        return provider
      }
      return instance
    }

    function getInstance() {
      current ??= makeInstance()
      return current
    }

    async function start(instance: Instance) {
      ensureActive(instance)
      instance.setupPromise ??= trackStartup(instance, async () =>
        instance.connector.setup?.(),
      )
      try {
        await instance.setupPromise
        ensureActive(instance)
        instance.ready = true
      } catch (error) {
        if (instance.active) {
          invalidate(instance, error)
        }
        throw error
      }
    }

    current = makeInstance(first)

    return {
      ...first,
      async connect(parameters) {
        const instance = getInstance()
        const { cancellations } = instance

        function ensureNotCancelled() {
          ensureActive(instance)
          if (instance.cancellations !== cancellations) {
            throw new Error('Wallet connection was cancelled')
          }
        }

        await start(instance)
        ensureNotCancelled()
        instance.released = false
        const result = await instance.connector.connect(parameters)
        // Approved after a cancel: close the session, or the wallet would show
        // a connection that the portal ignores.
        if (instance.active && instance.released) {
          await instance.connector.disconnect().catch(captureException)
        }
        ensureNotCancelled()
        return result
      },
      async disconnect() {
        const instance = current
        const canReuse = instance?.ready && instance.startupCount === 0
        try {
          if (instance) {
            instance.cancellations += 1
            instance.released = true
            // A started SDK is reused, as starting WalletConnect twice logs
            // warnings. An unfinished startup is discarded.
            if (canReuse) {
              await instance.connector.disconnect()
            } else {
              invalidate(instance)
            }
          }
        } finally {
          await clearRecent()
        }
      },
      getAccounts: () => getInstance().connector.getAccounts(),
      getChainId: () => getInstance().connector.getChainId(),
      async getProvider(parameters) {
        const instance = getInstance()
        if (!instance.ready || instance.released) {
          const recent = await config.storage?.getItem('recentConnectorId')
          if (recent !== first.id) {
            return undefined
          }
          await start(instance)
        }
        return instance.connector.getProvider(parameters)
      },
      async isAuthorized() {
        const instance = getInstance()
        const authorized = await instance.connector.isAuthorized()
        if (!authorized && instance.active) {
          await clearRecent()
        }
        return authorized
      },
      async setup() {},
      ...(first.switchChain && {
        switchChain: parameters =>
          getInstance().connector.switchChain!(parameters),
      }),
    }
  } satisfies CreateConnectorFn
