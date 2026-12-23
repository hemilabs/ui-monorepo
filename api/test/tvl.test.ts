import { describe, expect, it, vi } from 'vitest'

import { createTvl } from '../src/tvl.ts'

const { getBalance, multicall } = vi.hoisted(() => ({
  getBalance: vi.fn(),
  multicall: vi.fn(),
}))

vi.mock('../src/hemiClient.ts', () => ({
  getHemiClient: () => ({ multicall }),
}))

vi.mock('viem', async importOriginal => ({
  ...(await importOriginal()),
  createPublicClient: () => ({ getBalance }),
}))

vi.mock('../src/tvlTokens.ts', () => ({
  tvlTokens: [
    { address: '0x01', decimals: 8, priceClass: 'BTC', symbol: 'BTC8' },
    { address: '0x02', decimals: 18, priceClass: 'BTC', symbol: 'BTC18' },
    { address: '0x03', decimals: 18, priceClass: 'ETH', symbol: 'ETH' },
    { address: '0x04', decimals: 18, priceClass: 'HEMI', symbol: 'HEMI' },
    { address: '0x05', decimals: 6, priceClass: 'Stablecoin', symbol: 'USD6' },
  ],
}))

const getTokenPrices = vi.fn()
const { getTvl } = createTvl({ cache: { getTokenPrices } })

const prices = { BTC: '100000', ETH: '4000', HEMI: '0.02', USDC: '0.99' }

const supplies = [
  2n * 10n ** 8n,
  3n * 10n ** 18n,
  5n * 10n ** 18n,
  1000n * 10n ** 18n,
  7n * 10n ** 6n,
]

describe('getTvl', function () {
  it('calculates TVL correctly', async function () {
    getBalance.mockResolvedValueOnce(3n * 10n ** 18n)
    getTokenPrices.mockResolvedValueOnce({ prices })
    multicall.mockResolvedValueOnce(supplies)

    const tvl = await getTvl()

    expect(tvl).toBe(
      2 * 100000 + 3 * 100000 + 5 * 4000 + 1000 * 0.02 + 7 + 3 * 4000,
    )
  })

  it('throws when the portal balance fails', async function () {
    getBalance.mockRejectedValueOnce(new Error('Ethereum RPC error'))
    getTokenPrices.mockResolvedValueOnce({ prices })
    multicall.mockResolvedValueOnce(supplies)

    await expect(getTvl()).rejects.toThrow('Ethereum RPC error')
  })

  it('throws when a price is missing', async function () {
    getTokenPrices.mockResolvedValueOnce({
      prices: { BTC: '100000', ETH: null },
    })
    getBalance.mockResolvedValueOnce(0n)
    multicall.mockResolvedValueOnce(supplies)

    await expect(getTvl()).rejects.toThrow('Missing prices: ETH, HEMI')
  })

  it('throws when the multicall fails', async function () {
    getBalance.mockResolvedValueOnce(0n)
    getTokenPrices.mockResolvedValueOnce({ prices })
    multicall.mockRejectedValueOnce(new Error('RPC error'))

    await expect(getTvl()).rejects.toThrow('RPC error')
  })
})
