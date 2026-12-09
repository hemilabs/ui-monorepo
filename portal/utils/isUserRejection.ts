import { BaseError, UserRejectedRequestError } from 'viem'

export const isUserRejection = function (error: unknown) {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 4001
  ) {
    return true
  }

  return (
    error instanceof BaseError &&
    !!error.walk(cause => cause instanceof UserRejectedRequestError)
  )
}
