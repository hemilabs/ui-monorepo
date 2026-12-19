import { config } from './config.ts'
import { refreshHistory } from './cron/tokenPrices/refreshHistory.ts'
import { refreshPrices } from './cron/tokenPrices/refreshPrices.ts'
import { checkVaults } from './cron/vaultsMonitor/checkVaults.ts'
import { createKvStore } from './kvStore.ts'

const pricesCron = '*/5 * * * *'
const vaultsCron = '* * * * *'

async function runPrices(env: Env) {
  try {
    await refreshPrices({
      apiKey: env.COIN_MARKET_CAP_API_KEY ?? '',
      cache: createKvStore(env.CACHE_KV),
      slugs: config.coinMarketCapSlugs.join(','),
    })
    console.log('Token prices refreshed')
  } catch (err) {
    console.warn(`Failed to refresh token prices: ${err}`)
  }
}

async function runHistory(env: Env) {
  try {
    const saved = await refreshHistory({
      cache: createKvStore(env.CACHE_KV),
      coinMarketCap: {
        apiKey: env.COIN_MARKET_CAP_API_KEY ?? '',
        ids: Object.fromEntries(
          config.coinMarketCapIds.map(pair => pair.split(':')),
        ),
      },
    })
    if (saved) {
      console.log(`Price history refreshed with ${saved} days`)
    }
  } catch (err) {
    console.warn(`Failed to refresh the price history: ${err}`)
  }
}

async function runVaultsMonitor(env: Env) {
  try {
    await checkVaults({
      maxBlocksBehind: config.maxBlocksBehind,
      slack: {
        mention: env.SLACK_MENTION ?? '',
        webhookUrl: env.SLACK_WEBHOOK_URL ?? '',
      },
    })
    console.log('Vaults checked')
  } catch (err) {
    console.warn(`Failed to check vaults: ${err}`)
  }
}

export async function runScheduled({ cron, env }: { cron: string; env: Env }) {
  if (cron === vaultsCron) {
    await runVaultsMonitor(env)
  } else if (cron === pricesCron) {
    await Promise.all([runPrices(env), runHistory(env)])
  } else {
    console.warn(`Unknown cron: ${cron}`)
  }
}
