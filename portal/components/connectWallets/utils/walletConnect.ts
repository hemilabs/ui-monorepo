import { type Connector } from 'wagmi'

// Listens before connecting, as the SDK may only start with the connection.
// Resolves to an empty string if the wallet connects without a URI.
export const getWalletConnectUri = (
  connector: Connector,
  connect: () => Promise<unknown>,
) =>
  new Promise(function (resolve, reject) {
    function onMessage(message: { data?: unknown; type: string }) {
      if (message.type === 'display_uri') {
        resolve(message.data as string)
      }
    }
    connector.emitter.on('message', onMessage)
    connect()
      .finally(() => connector.emitter.off('message', onMessage))
      .then(() => resolve(''))
      .catch(reject)
  }) satisfies Promise<string>
