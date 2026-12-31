import { useNetworkType } from 'hooks/useNetworkType'

export const useMainnetHref = function (pathname: string) {
  const [networkType] = useNetworkType()
  return networkType === 'testnet'
    ? { pathname, query: { networkType: 'mainnet' } }
    : pathname
}
