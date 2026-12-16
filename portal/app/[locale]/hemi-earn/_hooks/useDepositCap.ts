import { skipToken, useQuery } from '@tanstack/react-query'
import { getRemoteMaxDeposit } from '@vetro-protocol/hemi-earn/actions'
import { hemi } from 'hemi-viem'
import { mainnet } from 'networks/mainnet'
import { getEvmL1PublicClient, getPublicClient } from 'utils/chainClients'
import { type Address } from 'viem'

export const getDepositCapQueryKey = (asset: Address | undefined) => [
  'hemi-earn',
  'remote-max-deposit',
  asset,
]

export const useDepositCap = (asset: Address | undefined) =>
  useQuery({
    queryFn:
      asset === undefined
        ? skipToken
        : () =>
            getRemoteMaxDeposit(getPublicClient(hemi.id), {
              asset,
              ethereumClient: getEvmL1PublicClient(mainnet.id),
            }),
    queryKey: getDepositCapQueryKey(asset),
    // The cap changes on Ethereum; refresh it so temporary blocks clear.
    refetchInterval: 60_000,
    retry: true,
    retryDelay: attempt => Math.min(1_000 * 2 ** attempt, 15_000),
  })
