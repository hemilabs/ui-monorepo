import { type QueryClient, useIsMutating } from '@tanstack/react-query'
import { type Chain } from 'viem'

type PositionOperation = {
  chainId: Chain['id']
  tokenId: bigint
}

// Keys are hashed with JSON.stringify, which can't serialize a bigint
export const getPositionOperationMutationKey = ({
  chainId,
  tokenId,
}: PositionOperation) => [
  'hemi-stake-position-operation',
  chainId,
  tokenId.toString(),
]

export const isOperatingPosition = (
  queryClient: QueryClient,
  position: PositionOperation,
) =>
  queryClient.isMutating({
    mutationKey: getPositionOperationMutationKey(position),
  }) > 0

export const useIsOperatingPosition = (position: PositionOperation) =>
  useIsMutating({ mutationKey: getPositionOperationMutationKey(position) }) > 0
