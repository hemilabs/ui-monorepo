import fetchJson from 'tiny-fetch-json'

import type { KvStore } from '../../kvStore.ts'

type Token = { quote?: { USD?: { price?: number } }; symbol: string }

const fetchTimeoutMs = 30 * 1000

const hasPrice = ({ quote }: Token) => typeof quote?.USD?.price === 'number'

async function fetchPrices({
  apiKey,
  slugs,
}: {
  apiKey: string
  slugs: string
}) {
  const url =
    'https://pro-api.coinmarketcap.com/v2/cryptocurrency/quotes/latest'
  const params = { slug: slugs }
  const headers = {
    'Accept-Encoding': 'deflate, gzip',
    'X-CMC_PRO_API_KEY': apiKey,
  }
  const fullUrl = `${url}?${new URLSearchParams(params).toString()}`
  const res = await fetchJson(fullUrl, {
    headers,
    signal: AbortSignal.timeout(fetchTimeoutMs),
  })
  const tokens = Object.values<Token>(res.data)
  const unpriced = tokens.filter(token => !hasPrice(token))
  if (unpriced.length > 0) {
    console.warn(
      `Skipped tokens without a price: ${unpriced.map(({ symbol }) => symbol).join(', ')}`,
    )
  }
  return Object.fromEntries(
    tokens
      .filter(hasPrice)
      .map(({ quote, symbol }) => [symbol.toUpperCase(), quote!.USD!.price!]),
  )
}

export async function refreshPrices({
  apiKey,
  cache,
  slugs,
}: {
  apiKey: string
  cache: Pick<KvStore, 'setTokenPrices'>
  slugs: string
}) {
  const prices = await fetchPrices({ apiKey, slugs })
  await cache.setTokenPrices(prices)
}
