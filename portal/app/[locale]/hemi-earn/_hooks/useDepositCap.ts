import { skipToken, useQuery } from '@tanstack/react-query'
import { getRemoteMaxDeposit } from '@vetro-protocol/hemi-earn/actions'
import { hemi } from 'hemi-viem'
import { mainnet } from 'networks/mainnet'
import { getEvmL1PublicClient, getPublicClient } from 'utils/chainClients'
import { type Address } from 'viem'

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
    queryKey: ['hemi-earn', 'remote-max-deposit', asset],
    retry: true,
    retryDelay: attempt => Math.min(1_000 * 2 ** attempt, 15_000),
  })
