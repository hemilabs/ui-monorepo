const historyPrefix = 'daily-prices:'
const pricePrefix = 'price:'
const priceTtlSeconds = 60 * 60
const timeKey = 'time'

type PriceHistory = Record<string, string>

export function createKvStore(kv: KVNamespace) {
  async function getTokenPrices() {
    const data: { prices: Record<string, string | null>; time?: string } = {
      prices: {},
    }
    const { keys } = await kv.list({ prefix: pricePrefix })
    const names = keys.map(({ name }) => name)
    const values = await kv.get(names.concat(timeKey))
    const time = values.get(timeKey)
    if (time) {
      data.time = new Date(Number.parseInt(time)).toISOString()
    }
    names.forEach(function (name) {
      data.prices[name.slice(pricePrefix.length)] = values.get(name) ?? null
    })
    return data
  }

  const getPriceHistory = (symbol: string) =>
    kv.get<PriceHistory>(`${historyPrefix}${symbol}`, 'json')

  const setPriceHistory = (symbol: string, history: PriceHistory) =>
    kv.put(`${historyPrefix}${symbol}`, JSON.stringify(history))

  const setTokenPrices = (prices: Record<string, number>) =>
    Promise.all(
      Object.entries(prices)
        .map(([symbol, price]) =>
          kv.put(`${pricePrefix}${symbol}`, String(price), {
            expirationTtl: priceTtlSeconds,
          }),
        )
        .concat(kv.put(timeKey, String(Date.now()))),
    )

  return {
    getPriceHistory,
    getTokenPrices,
    setPriceHistory,
    setTokenPrices,
  }
}

export type KvStore = ReturnType<typeof createKvStore>
