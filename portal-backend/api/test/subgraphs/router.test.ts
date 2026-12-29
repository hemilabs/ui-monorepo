import express from 'express'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { createSubgraphsRouter } from '../../src/subgraphs/router.ts'
import {
  getBtcDeposit,
  getBtcWithdrawals,
  getEvmDeposits,
  getEvmWithdrawals,
  getWithdrawalProofAndClaim,
} from '../../src/subgraphs/subgraph.ts'

vi.mock('../../src/subgraphs/subgraph.ts', () => ({
  getBtcDeposit: vi.fn(),
  getBtcWithdrawals: vi.fn(),
  getEvmDeposits: vi.fn(),
  getEvmWithdrawals: vi.fn(),
  getLastIndexedBlock: vi.fn(),
  getLockedPositions: vi.fn(),
  getTotalStaked: vi.fn(),
  getWithdrawalProofAndClaim: vi.fn(),
}))

let server: Server

beforeAll(async function () {
  server = express().use(createSubgraphsRouter()).listen(0)
  await new Promise(resolve => server.once('listening', resolve))
})

afterAll(() => new Promise(resolve => server.close(resolve)))

const request = (path: string) =>
  fetch(`http://localhost:${(server.address() as AddressInfo).port}${path}`)

const hex = '0123456789abcdefABCDEF'.padEnd(64, '0')
const nonHex = hex.replace('a', 'g')
const address = `0x${'1'.repeat(40)}`

describe('subgraphs router', function () {
  describe.each([
    {
      getPath: (hash: string) => `/43111/deposits/${hash}/btc`,
      malformed: [nonHex, `0x${hex}`, hex.slice(1), `${hex}0`],
      name: '/deposits/:hash/btc',
      query: getBtcDeposit,
      wellFormed: hex,
    },
    {
      getPath: (hash: string) => `/1/hashedWithdrawals/${hash}`,
      malformed: [
        `0x${nonHex}`,
        hex,
        `0x${hex.slice(1)}`,
        `0x${hex}0`,
        `00x${hex}`,
      ],
      name: '/hashedWithdrawals/:hash',
      query: getWithdrawalProofAndClaim,
      wellFormed: `0x${hex}`,
    },
  ])('$name', function ({ getPath, malformed, query, wellFormed }) {
    it.each(malformed)('answers 400 to the hash %j', async function (hash) {
      const res = await request(getPath(hash))

      expect(res.status).toBe(400)
      expect(query).not.toHaveBeenCalled()
    })

    it('answers 404 to a well-formed hash with no match', async function () {
      vi.mocked(query).mockResolvedValue(null)

      const res = await request(getPath(wellFormed))

      expect(res.status).toBe(404)
      expect(query).toHaveBeenCalledOnce()
    })
  })

  it.each([
    ['fromBlock=9007199254740992', 'fromBlock is too large'],
    ['limit=0', 'limit must be between 1 and 1000'],
    ['limit=1001', 'limit must be between 1 and 1000'],
    ['skip=5001', 'skip must be at most 5000'],
  ])('answers 400 to %s', async function (queryString, error) {
    const res = await request(`/1/deposits/${address}?${queryString}`)

    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error })
    expect(getEvmDeposits).not.toHaveBeenCalled()
  })

  it('accepts the minimum limit', async function () {
    vi.mocked(getEvmDeposits).mockResolvedValue([])

    const res = await request(`/1/deposits/${address}?limit=1`)

    expect(res.status).toBe(200)
  })

  it.each([
    { path: `/1/deposits/${address}`, query: getEvmDeposits },
    { path: `/43111/withdrawals/${address}/btc`, query: getBtcWithdrawals },
    { path: `/43111/withdrawals/${address}/evm`, query: getEvmWithdrawals },
  ])('accepts the maximum values on $path', async function ({ path, query }) {
    vi.mocked(query).mockResolvedValue([])

    const res = await request(
      `${path}?fromBlock=9007199254740991&limit=1000&skip=5000`,
    )

    expect(res.status).toBe(200)
    expect(query).toHaveBeenCalledWith(
      expect.objectContaining({
        fromBlock: 9007199254740991,
        limit: 1000,
        skip: 5000,
      }),
    )
  })
})
