import { type NetworkType, useNetworkType } from 'hooks/useNetworkType'
import { useUmami } from 'hooks/useUmami'

export const useSelectNetwork = function () {
  const [networkType, setNetworkType] = useNetworkType()
  const { track } = useUmami()

  const selectNetwork = function (type: NetworkType) {
    setNetworkType(type)
    track?.(
      type === 'mainnet'
        ? 'nav - testnet to mainnet'
        : 'nav - mainnet to testnet',
    )
  }

  return { networkType, selectNetwork }
}
