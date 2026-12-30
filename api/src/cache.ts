import type { MiddlewareHandler } from 'hono'
import { cache } from 'hono/cache'

import { createOriginFn } from './originFn.ts'

export const cacheFor = function (seconds: number) {
  const cacheMiddleware = cache({
    cacheControl: `max-age=${seconds}`,
    cacheName: 'portal-api',
    keyGenerator(c) {
      const url = new URL(c.req.url)
      return `${url.origin}${url.pathname}`
    },
    vary: ['Origin'],
  })
  return function (c, next) {
    const origin = c.req.header('Origin')
    if (origin && !createOriginFn(c.env.ORIGINS)(origin)) {
      const headers = new Headers(c.req.raw.headers)
      headers.delete('Origin')
      c.req.raw = new Request(c.req.raw, { headers })
    }
    return cacheMiddleware(c, next)
  } satisfies MiddlewareHandler
}
