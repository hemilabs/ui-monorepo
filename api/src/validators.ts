import type { Context, Next } from 'hono'
import type { Address } from 'viem'

import { isPeriod } from './periods.ts'
import {
  isChainId,
  isInteger,
  isLimitInRange,
  maxFromBlock,
  maxLimit,
  maxSkip,
} from './subgraphs/utils.ts'

type QueryParams = { fromBlock: number; limit?: number; skip?: number }

declare module 'hono' {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- declaration merging needs an interface
  interface ContextVariableMap {
    address: Address
    chainId: number
    queryParams: QueryParams
  }
}

const addressRegExp = /^0x[0-9a-fA-F]{40}$/

const badRequest = (c: Context) => c.json({ error: 'Bad Request' }, 400)

const notFound = (c: Context) => c.json({ error: 'Not Found' }, 404)

export const validateChainId = (chainIds: number[]) =>
  async function (c: Context, next: Next) {
    const chainIdStr = c.req.param('chainId')
    if (!chainIdStr || !isChainId(chainIdStr)) {
      return badRequest(c)
    }
    const chainId = Number.parseInt(chainIdStr)
    if (!chainIds.includes(chainId)) {
      return notFound(c)
    }
    c.set('chainId', chainId)
    return next()
  }

export async function validateAddress(c: Context, next: Next) {
  const address = c.req.param('address')
  if (!address || !addressRegExp.test(address)) {
    return badRequest(c)
  }
  c.set('address', address as Address)
  return next()
}

const validateHash = (hashRegExp: RegExp) =>
  async function (c: Context, next: Next) {
    const hash = c.req.param('hash')
    if (!hash || !hashRegExp.test(hash)) {
      return badRequest(c)
    }
    return next()
  }

export const validateBtcTxId = validateHash(/^[0-9a-fA-F]{64}$/)

export const validateHashedWithdrawal = validateHash(/^0x[0-9a-fA-F]{64}$/)

export async function validatePeriod(c: Context, next: Next) {
  const period = c.req.param('period')
  if (!period || !isPeriod(period)) {
    return badRequest(c)
  }
  return next()
}

export async function parseQueryParams(c: Context, next: Next) {
  const { fromBlock = '0', limit, skip } = c.req.query()
  if (!isInteger(fromBlock)) {
    return c.json({ error: 'fromBlock must be a number' }, 400)
  }
  const queryParams: QueryParams = { fromBlock: Number.parseInt(fromBlock) }
  if (queryParams.fromBlock > maxFromBlock) {
    return c.json({ error: `fromBlock must be at most ${maxFromBlock}` }, 400)
  }
  if (limit) {
    if (!isInteger(limit)) {
      return c.json({ error: 'limit must be a number' }, 400)
    }
    queryParams.limit = Number.parseInt(limit)
    if (!isLimitInRange(queryParams.limit)) {
      return c.json({ error: `limit must be between 1 and ${maxLimit}` }, 400)
    }
  }
  if (skip) {
    if (!isInteger(skip)) {
      return c.json({ error: 'skip must be a number' }, 400)
    }
    queryParams.skip = Number.parseInt(skip)
    if (queryParams.skip > maxSkip) {
      return c.json({ error: `skip must be at most ${maxSkip}` }, 400)
    }
  }
  c.set('queryParams', queryParams)
  return next()
}
