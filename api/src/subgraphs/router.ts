import { hemi, hemiSepolia } from 'hemi-viem'
import { Hono } from 'hono'
import { mainnet, sepolia } from 'viem/chains'

import { cacheFor } from '../cache.ts'
import type { AppEnv } from '../types.ts'
import {
  parseQueryParams,
  validateAddress,
  validateBtcTxId,
  validateChainId,
  validateHashedWithdrawal,
} from '../validators.ts'

import { getBtcDepositOnHemi } from './routeHandlers/getBtcDepositOnHemi.ts'
import { getLockedPositionsHandler } from './routeHandlers/getLockedPositions.ts'
import { getWithdrawalProofAndClaimHandler } from './routeHandlers/getWithdrawalProofAndClaim.ts'
import {
  getBtcWithdrawals,
  getEvmDeposits,
  getEvmWithdrawals,
  getLastIndexedBlock,
  getTotalStaked,
} from './subgraph.ts'

const ethereumChainIds = [mainnet.id, sepolia.id]
const hemiChainIds = [hemi.id, hemiSepolia.id]

export function createSubgraphsRouter() {
  const router = new Hono<AppEnv>()

  router.get(
    '/:chainId/deposits/meta',
    validateChainId(ethereumChainIds),
    async c =>
      c.json({
        number: await getLastIndexedBlock(c.get('chainId')),
      }),
  )

  router.get(
    '/:chainId/withdrawals/meta',
    validateChainId(hemiChainIds),
    async c =>
      c.json({
        number: await getLastIndexedBlock(c.get('chainId')),
      }),
  )

  router.get(
    '/:chainId/deposits/:hash/btc',
    validateChainId(hemiChainIds),
    validateBtcTxId,
    getBtcDepositOnHemi,
  )

  router.get(
    '/:chainId/deposits/:address',
    validateChainId(ethereumChainIds),
    validateAddress,
    parseQueryParams,
    async c =>
      c.json({
        deposits: await getEvmDeposits({
          address: c.get('address'),
          chainId: c.get('chainId'),
          ...c.get('queryParams'),
        }),
      }),
  )

  router.get(
    '/:chainId/hashedWithdrawals/:hash',
    validateChainId(ethereumChainIds),
    validateHashedWithdrawal,
    getWithdrawalProofAndClaimHandler,
  )

  router.get(
    '/:chainId/withdrawals/:address/:type{btc|evm}',
    validateChainId(hemiChainIds),
    validateAddress,
    parseQueryParams,
    async function (c) {
      const getWithdrawals =
        c.req.param('type') === 'evm' ? getEvmWithdrawals : getBtcWithdrawals
      return c.json({
        withdrawals: await getWithdrawals({
          address: c.get('address'),
          chainId: c.get('chainId'),
          ...c.get('queryParams'),
        }),
      })
    },
  )

  router.get(
    '/:chainId/staked',
    validateChainId(hemiChainIds),
    cacheFor(30),
    async c =>
      c.json({
        staked: await getTotalStaked(c.get('chainId')),
      }),
  )

  router.get(
    '/:chainId/locks/:address',
    validateChainId(hemiChainIds),
    validateAddress,
    getLockedPositionsHandler,
  )

  return router
}
