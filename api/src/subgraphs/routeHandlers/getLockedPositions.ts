import type { Context } from 'hono'

import type { AppEnv } from '../../types.ts'
import { getLockedPositions } from '../subgraph.ts'

export async function getLockedPositionsHandler(c: Context<AppEnv>) {
  const chainId = c.get('chainId')
  const address = c.get('address')

  const positions = await getLockedPositions({
    address,
    chainId,
  })

  return c.json({ positions })
}
