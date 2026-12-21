import type { ErrorEvent, EventHint } from '@sentry/react'

// EIP-1193 codes: 4001 is a user rejection, 4100 unauthorized, 4900 disconnected
const walletProviderErrorCodes = [4001, 4100, 4900]

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

// WalletConnect logs records with a string context to the console, so they
// reach Sentry as "[object Object]" messages.
const isWalletConnectLogRecord = (value: unknown) =>
  isObject(value) && typeof value.context === 'string'

const isReownConfigLog = (value: unknown) =>
  typeof value === 'string' && value.startsWith('[Reown Config]')

const hasWalletProviderErrorCode = (exception: unknown) =>
  isObject(exception) &&
  typeof exception.code === 'number' &&
  walletProviderErrorCodes.includes(exception.code)

const isPendingWalletRequestError = (exception: unknown) =>
  isObject(exception) &&
  exception.code === -32002 &&
  typeof exception.message === 'string' &&
  exception.message.includes('already pending')

export const isWalletNoise = function (event: ErrorEvent, hint: EventHint) {
  const args = event.extra?.arguments
  return (
    (Array.isArray(args) &&
      (isReownConfigLog(args[0]) || args.some(isWalletConnectLogRecord))) ||
    hasWalletProviderErrorCode(hint.originalException) ||
    isPendingWalletRequestError(hint.originalException)
  )
}
