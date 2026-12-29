import { type Connector } from 'wagmi'

export const getWalletConnectUri = (
  connector: Connector,
  connect: () => Promise<unknown>,
  signal?: AbortSignal,
) =>
  new Promise(function (resolve, reject) {
    const handlers = {
      abort() {
        handlers.cleanup()
        resolve('')
      },
      cleanup() {
        connector.emitter.off('message', handlers.message)
        signal?.removeEventListener('abort', handlers.abort)
      },
      message(message: { data?: unknown; type: string }) {
        if (
          message.type !== 'display_uri' ||
          typeof message.data !== 'string'
        ) {
          return
        }
        handlers.cleanup()
        resolve(message.data)
      },
    }

    if (signal?.aborted) {
      resolve('')
      return
    }
    connector.emitter.on('message', handlers.message)
    signal?.addEventListener('abort', handlers.abort, { once: true })
    let connection: Promise<unknown>
    try {
      connection = connect()
    } catch (error) {
      handlers.cleanup()
      reject(error)
      return
    }
    connection
      .then(function () {
        handlers.cleanup()
        resolve('')
      })
      .catch(function (error) {
        handlers.cleanup()
        reject(error)
      })
  }) satisfies Promise<string>
