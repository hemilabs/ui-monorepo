import { hemi } from 'hemi-viem'
import {
  createPublicClient,
  erc20Abi,
  formatEther,
  formatUnits,
  http,
} from 'viem'
import { mainnet } from 'viem/chains'

import { getHemiClient } from './hemiClient.ts'
import type { Cache } from './redis.ts'
import { type PriceClass, tvlTokens } from './tvlTokens.ts'

const client = getHemiClient(hemi.id)
const ethereumClient = createPublicClient({ chain: mainnet, transport: http() })

const marketPriceClasses = ['BTC', 'ETH', 'HEMI'] as const

type TvlOptions = { cache: Pick<Cache, 'getTokenPrices'> }

export function createTvl({ cache }: TvlOptions) {
  async function getClassPrices() {
    const { prices } = await cache.getTokenPrices()
    const classPrices = marketPriceClasses.map(
      priceClass => [priceClass, Number(prices[priceClass])] as const,
    )
    const missing = classPrices
      .filter(([, price]) => !(price > 0))
      .map(([priceClass]) => priceClass)
    if (missing.length > 0) {
      throw new Error(`Missing prices: ${missing.join(', ')}`)
    }
    return { ...Object.fromEntries(classPrices), Stablecoin: 1 } as Record<
      PriceClass,
      number
    >
  }

  const getSupplies = () =>
    client.multicall({
      allowFailure: false,
      contracts: tvlTokens.map(({ address }) => ({
        abi: erc20Abi,
        address,
        functionName: 'totalSupply' as const,
      })),
    })

  const getNativeEth = () =>
    ethereumClient.getBalance({
      address: hemi.contracts.portal[mainnet.id].address,
    })

  async function getTvl() {
    try {
      const [prices, supplies, nativeEth] = await Promise.all([
        getClassPrices(),
        getSupplies(),
        getNativeEth(),
      ])
      return tvlTokens
        .map(
          ({ decimals, priceClass }, i) =>
            Number(formatUnits(supplies[i], decimals)) * prices[priceClass],
        )
        .reduce(
          (sum, value) => sum + value,
          Number(formatEther(nativeEth)) * prices.ETH,
        )
    } catch (err) {
      console.warn(
        `Failed to calculate the TVL: ${
          err instanceof Error ? err.message : JSON.stringify(err)
        }`,
      )
      throw err
    }
  }

  return {
    getTvl,
  }
}
