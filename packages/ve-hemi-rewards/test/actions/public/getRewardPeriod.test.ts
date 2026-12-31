import {
  getAddress as toChecksumAddress,
  type Address,
  type PublicClient,
} from 'viem'
import { readContract } from 'viem/actions'
import { hemi } from 'viem/chains'
import { describe, expect, it, vi } from 'vitest'

import { veHemiRewardsAbi } from '../../../abi'
import { getRewardPeriod } from '../../../actions/public/getRewardPeriod'

vi.mock('viem/actions', () => ({
  readContract: vi.fn(),
}))

vi.mock('../../../constants', () => ({
  getVeHemiRewardsContractAddress: vi.fn(() => '0x123'),
}))

describe('getRewardPeriod', function () {
  const mockClient = {
    chain: hemi,
  } as PublicClient

  const tokenAddress: Address = '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd'
  const timestamp = 1_700_000_000

  it.each([
    ['lowercase', tokenAddress],
    ['checksummed', toChecksumAddress(tokenAddress)],
  ])(
    'should read the reward period with the correct params for a %s address',
    async function (_label, address) {
      await getRewardPeriod(mockClient, { timestamp, tokenAddress: address })

      expect(readContract).toHaveBeenCalledWith(mockClient, {
        abi: veHemiRewardsAbi,
        address: '0x123',
        args: [toChecksumAddress(tokenAddress), BigInt(timestamp)],
        functionName: 'rewardPeriods',
      })
    },
  )

  it('throws when client is not defined', async function () {
    await expect(
      // @ts-expect-error testing invalid input
      getRewardPeriod(undefined, { timestamp, tokenAddress }),
    ).rejects.toThrow('Client is not defined')
  })

  it('throws when client chain is not defined', async function () {
    const invalidClient = {}

    await expect(
      // @ts-expect-error testing invalid input
      getRewardPeriod(invalidClient, { timestamp, tokenAddress }),
    ).rejects.toThrow('Client chain is not defined')
  })

  it('throws on non-integer timestamp', async function () {
    await expect(
      getRewardPeriod(mockClient, { timestamp: 1.5, tokenAddress }),
    ).rejects.toThrow('Invalid timestamp')
  })

  it('throws on NaN timestamp', async function () {
    await expect(
      getRewardPeriod(mockClient, { timestamp: Number.NaN, tokenAddress }),
    ).rejects.toThrow('Invalid timestamp')
  })

  it('throws on Infinity timestamp', async function () {
    await expect(
      getRewardPeriod(mockClient, {
        timestamp: Number.POSITIVE_INFINITY,
        tokenAddress,
      }),
    ).rejects.toThrow('Invalid timestamp')
  })

  it('throws on negative timestamp', async function () {
    await expect(
      getRewardPeriod(mockClient, { timestamp: -1, tokenAddress }),
    ).rejects.toThrow('Invalid timestamp')
  })

  it('throws on malformed token address', async function () {
    await expect(
      getRewardPeriod(mockClient, {
        timestamp,
        tokenAddress: '0xnot-an-address',
      }),
    ).rejects.toThrow('Invalid token address')
  })
})
