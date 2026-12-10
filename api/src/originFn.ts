import { globToRegExp } from './globToRegExp.ts'

export function createOriginFn(origins: string) {
  const allowedOrigins = origins
    .split(',')
    .map(origin => (/\*/.test(origin) ? globToRegExp(origin) : origin))
  return function (requestOrigin: string) {
    const isAllowed = allowedOrigins.some(origin =>
      typeof origin === 'string'
        ? origin === requestOrigin
        : origin.test(requestOrigin),
    )
    return isAllowed ? requestOrigin : null
  }
}
