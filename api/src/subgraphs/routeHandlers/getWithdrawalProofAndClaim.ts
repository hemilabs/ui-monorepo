import type { Context } from 'hono'

import type { AppEnv } from '../../types.ts'
import { getWithdrawalProofAndClaim } from '../subgraph.ts'

export const getWithdrawalProofAndClaimHandler = async function (
  c: Context<AppEnv>,
) {
  const hash = c.req.param('hash') as string
  const chainId = c.get('chainId')
  const withdrawal = await getWithdrawalProofAndClaim({
    chainId,
    hashedWithdrawal: hash,
  })
  if (!withdrawal) {
    return c.json({ error: 'Withdrawal not found' }, 404)
  }
  return c.json(withdrawal)
}
