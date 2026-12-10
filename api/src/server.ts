import * as Sentry from '@sentry/cloudflare'
import { env as workerEnv } from 'cloudflare:workers'
import { hemi, hemiSepolia } from 'hemi-viem'
import { type Context, Hono } from 'hono'
import { cors } from 'hono/cors'
import { secureHeaders } from 'hono/secure-headers'

import { getBtcVaultsData } from './btcVaults.ts'
import { cacheFor } from './cache.ts'
import { config } from './config.ts'
import { BadRequestError } from './errors.ts'
import { createKvStore } from './kvStore.ts'
import { withLastGood } from './lastGood.ts'
import { createNetStats } from './netStats.ts'
import { createOriginFn } from './originFn.ts'
import { createCheckPriceSymbol, createPriceHistory } from './priceHistory.ts'
import { runScheduled } from './scheduled.ts'
import { UpstreamGraphQLError } from './subgraphs/errors.ts'
import { createSubgraphsRouter } from './subgraphs/router.ts'
import { createSupplyIndexer } from './supplyIndexer.ts'
import { createTvl } from './tvl.ts'
import type { AppEnv } from './types.ts'
import { validateChainId, validatePeriod } from './validators.ts'
import { getHemiStake } from './veHemi/stake.ts'
import { createHemiStakeRewards } from './veHemi/stakeRewards.ts'

const hemiChainIds = [hemi.id, hemiSepolia.id]

const checkPriceSymbol = createCheckPriceSymbol(
  config.coinMarketCapIds.join(','),
)

const { getNetStats } = createNetStats({
  hemi: workerEnv.RPC_URL_HEMI ?? hemi.rpcUrls.default.http[0],
})

const lastGood = <T>(c: Context<AppEnv>, fn: () => Promise<T>) =>
  withLastGood({
    fn,
    key: c.req.path,
    kv: c.env.CACHE_KV,
    waitUntil: promise => c.executionCtx.waitUntil(promise),
  })

const getSupplyIndexer = (c: Context<AppEnv>) =>
  createSupplyIndexer({
    cache: createKvStore(c.env.CACHE_KV),
    ...config.supply,
  })

export const app = new Hono<AppEnv>()

app.use('*', (c, next) =>
  cors({ origin: createOriginFn(c.env.ORIGINS) })(c, next),
)

app.use('*', secureHeaders())

app.get(
  '/btc-vaults/:chainId',
  validateChainId(hemiChainIds),
  cacheFor(60),
  async c => c.json(await getBtcVaultsData(c.req.param('chainId'))),
)

app.get('/circulating', cacheFor(5 * 60), async c =>
  c.text(await lastGood(c, getSupplyIndexer(c).getCirculatingSupply)),
)

app.get('/hemi-stake', cacheFor(5 * 60), async c =>
  c.json(await lastGood(c, getHemiStake)),
)

app.get('/net-stats', cacheFor(60 * 60), async c => c.json(await getNetStats()))

app.get('/prices', cacheFor(60), async c =>
  c.json(await lastGood(c, createKvStore(c.env.CACHE_KV).getTokenPrices)),
)

app.get(
  '/price-history/:symbol/:period',
  checkPriceSymbol,
  validatePeriod,
  cacheFor(5 * 60),
  async function (c) {
    const { getPriceHistory } = createPriceHistory({
      cache: createKvStore(c.env.CACHE_KV),
    })
    return c.json(
      await lastGood(c, () =>
        getPriceHistory(c.req.param('symbol'), c.req.param('period')),
      ),
    )
  },
)

app.get(
  '/hemi-stake/rewards/:period',
  validatePeriod,
  cacheFor(5 * 60),
  async function (c) {
    const { getHemiStakeRewards } = createHemiStakeRewards({
      cache: createKvStore(c.env.CACHE_KV),
    })
    return c.json(
      await lastGood(c, () => getHemiStakeRewards(c.req.param('period'))),
    )
  },
)

app.get('/supply-history/:period', validatePeriod, cacheFor(60 * 60), async c =>
  c.json(
    await lastGood(c, () =>
      getSupplyIndexer(c).getSupplyHistory(c.req.param('period')),
    ),
  ),
)

app.get('/tvl', cacheFor(12 * 60 * 60), async function (c) {
  const { getTvl } = createTvl({ cache: createKvStore(c.env.CACHE_KV) })
  return c.json(await lastGood(c, async () => ({ tvl: await getTvl() })))
})

app.route('/subgraphs', createSubgraphsRouter())

app.notFound(c => c.json({ error: 'Not Found' }, 404))

app.onError(function (error, c) {
  Sentry.captureException(error)
  if (error instanceof BadRequestError) {
    return c.json({ error: 'Bad Request' }, 400)
  }
  if (error instanceof UpstreamGraphQLError) {
    console.warn('Upstream GraphQL error:', error)
    return c.json({ error: 'Bad Gateway' }, 502)
  }
  console.error('Internal Server Error:', error)
  return c.json({ error: 'Internal Server Error' }, 500)
})

const handler = {
  fetch: app.fetch,
  async scheduled(controller: ScheduledController, env: Env) {
    await runScheduled({ cron: controller.cron, env })
  },
} satisfies ExportedHandler<Env>

export default Sentry.withSentry(
  (env: Env) => ({
    dsn: env.SENTRY_DSN,
    environment: 'production',
    integrations: [
      Sentry.consoleLoggingIntegration({ levels: ['log', 'warn', 'error'] }),
    ],
  }),
  handler,
)
