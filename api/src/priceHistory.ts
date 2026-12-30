import type { MiddlewareHandler } from 'hono'

import { BadRequestError } from './errors.ts'
import type { KvStore } from './kvStore.ts'
import { getPeriodDates, isPeriod } from './periods.ts'

export function createPriceHistory({
  cache,
}: {
  cache: Pick<KvStore, 'getPriceHistory'>
}) {
  async function getPriceHistory(symbol: string, period: string) {
    if (!isPeriod(period)) {
      throw new BadRequestError(`${period} is not a price history period`)
    }
    const prices = await cache.getPriceHistory(symbol)
    if (!prices) {
      throw new Error(`${symbol} has no price history`)
    }
    const { firstDate, lastDate } = getPeriodDates(period)
    return Object.entries(prices)
      .filter(([date]) => date >= firstDate && date <= lastDate)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, priceUsd]) => ({ date, priceUsd }))
  }

  return { getPriceHistory }
}

export function createCheckPriceSymbol(coinMarketCapIds: string) {
  const symbols = coinMarketCapIds.split(',').map(pair => pair.split(':')[0])
  const checkPriceSymbol: MiddlewareHandler = async function (c, next) {
    const symbol = c.req.param('symbol')
    if (!symbol || !/^[A-Z0-9]+$/.test(symbol)) {
      return c.json({ error: 'Bad Request' }, 400)
    }
    if (!symbols.includes(symbol)) {
      return c.json({ error: 'Not Found' }, 404)
    }
    return next()
  }
  return checkPriceSymbol
}
