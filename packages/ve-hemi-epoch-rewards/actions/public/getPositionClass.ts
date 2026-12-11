import { type Client } from 'viem'
import { readContract } from 'viem/actions'

import { getVeHemiEpochRewardsContractAddress } from '../../constants.ts'
import { veHemiEpochRewardsAbi } from '../../rewardsAbi.ts'

export const getPositionClass = function (
  client: Client,
  { tokenId }: { tokenId: bigint },
) {
  if (!client.chain) {
    throw new Error('Client chain is not defined')
  }

  // The Lens does not expose a standalone position-class read, so read it directly.
  return readContract(client, {
    abi: veHemiEpochRewardsAbi,
    address: getVeHemiEpochRewardsContractAddress(client.chain.id),
    args: [tokenId],
    functionName: 'positionClass',
  })
}
