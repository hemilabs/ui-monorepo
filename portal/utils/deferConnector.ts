import { type CreateConnectorFn } from 'wagmi'

type StoredState = {
  state?: { connections?: Map<string, { connector: { id: string } }> }
}

/**
 * Keeps a wallet SDK from starting until the user picks that wallet, or until a
 * stored connection needs it. From then on wagmi's connector does everything.
 */
export const deferConnector = (createConnector: () => CreateConnectorFn) =>
  function (config) {
    let connector = createConnector()(config)
    // Injected wallets have no SDK to defer
    if (connector.type === 'injected') {
      return connector
    }

    const { id } = connector
    let lastAttempt = 0
    let started = false
    let starting: Promise<void> | undefined

    async function startSdk() {
      try {
        await connector.setup?.()
        await connector.getProvider()
        started = true
      } catch (error) {
        // Connectors cache a failed start, so a retry needs a new one
        connector = createConnector()(config)
        starting = undefined
        throw error
      }
    }

    function start() {
      starting ??= startSdk()
      return starting
    }

    // wagmi removes a connection from its store on every disconnect, while
    // recentConnectorId stays there
    async function hasStoredConnection() {
      const store = (await config.storage?.getItem(
        'store',
      )) as StoredState | null
      return Array.from(store?.state?.connections?.values() ?? []).some(
        connection => connection.connector.id === id,
      )
    }

    return {
      ...connector,
      async connect(parameters) {
        lastAttempt += 1
        const attempt = lastAttempt
        await start()
        if (attempt !== lastAttempt) {
          // Left while the SDK was loading. Rejecting would make wagmi report
          // "disconnected" and close the QR code of a newer attempt.
          return new Promise(() => undefined)
        }
        return connector.connect(parameters)
      },
      async disconnect() {
        lastAttempt += 1
        if (started) {
          await connector.disconnect()
        }
      },
      getAccounts: () => connector.getAccounts(),
      getChainId: () => connector.getChainId(),
      async getProvider(parameters) {
        if (!started) {
          if (!(await hasStoredConnection())) {
            return undefined
          }
          await start()
        }
        return connector.getProvider(parameters)
      },
      isAuthorized: () => connector.isAuthorized(),
      async setup() {},
      ...(connector.switchChain && {
        switchChain: parameters => connector.switchChain!(parameters),
      }),
    }
  } satisfies CreateConnectorFn
