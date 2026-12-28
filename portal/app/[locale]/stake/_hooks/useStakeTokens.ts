import { useHemi } from 'hooks/useHemi'
import { useNetworkType } from 'hooks/useNetworkType'
import { useMemo } from 'react'
import { tokenList } from 'tokenList'
import { StakeToken } from 'types/stake'
import { isStakeEnabledOnTestnet } from 'utils/stake'
import { isStakeToken } from 'utils/token'

// Some tokens use a custom token symbol only for the stake. Replace that here.
const replaceSymbol = (token: StakeToken) =>
  token.extensions?.stakeSymbol
    ? { ...token, symbol: token.extensions.stakeSymbol }
    : token

export const useStakeTokens = function () {
  const [networkType] = useNetworkType()
  const { id, testnet } = useHemi()

  const stakeEnabledTestnet = isStakeEnabledOnTestnet(networkType)

  return useMemo(
    () =>
      tokenList.tokens
        .filter(isStakeToken)
        .filter(t => t.chainId === id && (!testnet || stakeEnabledTestnet))
        .map(replaceSymbol),
    [id, stakeEnabledTestnet, testnet],
  )
}
