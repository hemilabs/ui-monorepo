import type { Context } from 'hono'

import type { AppEnv } from '../../types.ts'
import { getBtcDeposit } from '../subgraph.ts'

export const getBtcDepositOnHemi = async function (c: Context<AppEnv>) {
  const chainId = c.get('chainId')
  const hash = c.req.param('hash') as string

  const deposit = await getBtcDeposit({
    chainId,
    depositTxId: hash,
  })

  if (deposit === null) {
    return c.json({ error: 'BTC deposit not found' }, 404)
  }

  return c.json(deposit)
}
