import { setupExpressErrorHandler } from '@sentry/node'
import config from 'config'
import cors from 'cors'
import express, { type ErrorRequestHandler, type RequestHandler } from 'express'

import { getBtcVaultsData } from './btc-vaults.ts'
import { BadRequestError } from './errors.ts'
import { globToRegExp } from './glob-to-regexp.ts'
import { createNetStats, type NetStatsOptions } from './net-stats.ts'
import { isPeriod } from './periods.ts'
import { createCheckPriceSymbol, createPriceHistory } from './price-history.ts'
import { createRedisCache, type RedisOptions } from './redis.ts'
import { UpstreamGraphQLError } from './subgraphs/errors.ts'
import { createSubgraphsRouter } from './subgraphs/router.ts'
import {
  createSupplyIndexer,
  type SupplyIndexerOptions,
} from './supply-indexer.ts'
import { toJsonMiddleware, toTextMiddleware } from './to-middleware.ts'
import { createTvl } from './tvl.ts'
import { getHemiStake } from './ve-hemi/stake.ts'
import { createHemiStakeRewards } from './ve-hemi/stakeRewards.ts'

const { getNetStats } = createNetStats(config.get<NetStatsOptions>('rpcUrl'))
const cache = createRedisCache(config.get<RedisOptions>('redis'))

const { getHemiStakeRewards } = createHemiStakeRewards({ cache })

const { getTvl } = createTvl({ cache })

const { getPriceHistory } = createPriceHistory({ cache })

const checkPriceSymbol = createCheckPriceSymbol(
  config.get<string>('coinMarketCapIds'),
)

const { getCirculatingSupply, getSupplyHistory } = createSupplyIndexer({
  ...config.get<Pick<SupplyIndexerOptions, 'corrections' | 'merkleLocked'>>(
    'supply',
  ),
  cache,
})

export const app = express()

app.disable('x-powered-by')

const origins = config.get<string>('origins')

const origin = origins.split(',').map(o => (/\*/.test(o) ? globToRegExp(o) : o))

app.use(cors({ origin }))

app.get(
  /\/btc-vaults\/(7?43111)/, // Hemi and Hemi Sepolia only
  toJsonMiddleware(getBtcVaultsData, {
    maxAge: config.get<number>('btcVaults.cacheMin') * 60 * 1000,
  }),
)

app.get(
  '/circulating',
  toTextMiddleware(getCirculatingSupply, {
    revalidate: 5 * 60 * 1000,
  }),
)

app.get(
  '/hemi-stake',
  toJsonMiddleware(getHemiStake, {
    revalidate: 5 * 60 * 1000,
  }),
)

app.get(
  '/net-stats',
  toJsonMiddleware(getNetStats, {
    maxAge: 60 * 60 * 1000,
  }),
)

app.get(
  '/prices',
  toJsonMiddleware(cache.getTokenPrices, {
    revalidate: 60 * 1000,
  }),
)

const checkPeriod: RequestHandler = function (req, res, next) {
  const { period } = req.params
  if (typeof period !== 'string' || !isPeriod(period)) {
    res.status(400).send({ error: 'Bad Request' })
    return
  }
  next()
}

app.get(
  '/price-history/:symbol/:period',
  checkPriceSymbol,
  checkPeriod,
  toJsonMiddleware(getPriceHistory, {
    resolver: (symbol, period) => `${symbol}:${period}`,
    revalidate: 5 * 60 * 1000,
  }),
)

app.get(
  '/hemi-stake/rewards/:period',
  checkPeriod,
  toJsonMiddleware(getHemiStakeRewards, { revalidate: 5 * 60 * 1000 }),
)

app.get(
  '/supply-history/:period',
  checkPeriod,
  toJsonMiddleware(getSupplyHistory, {
    revalidate: 60 * 60 * 1000,
  }),
)

app.get(
  '/tvl',
  toJsonMiddleware(async () => ({ tvl: await getTvl() }), {
    revalidate: config.get<number>('tvl.revalidateMin') * 60 * 1000,
  }),
)

app.use('/subgraphs', createSubgraphsRouter())

const notFoundHandler: RequestHandler = function (req, res) {
  res.status(404).send({ error: 'Not Found' })
}
app.use(notFoundHandler)

setupExpressErrorHandler(app)

const errorHandler: ErrorRequestHandler = function (error, _req, res, _next) {
  if (error instanceof BadRequestError) {
    res.status(400).send({ error: 'Bad Request' })
    return
  }
  if (error instanceof UpstreamGraphQLError) {
    // Intentionally not filtered from Sentry — upstream issues are still
    // tracked there
    console.warn('Upstream GraphQL error:', error)
    res.status(502).send({ error: 'Bad Gateway' })
    return
  }
  console.error('Internal Server Error:', error)
  res.status(500).send({ error: 'Internal Server Error' })
}
app.use(errorHandler)
