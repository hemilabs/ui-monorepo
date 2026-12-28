import { HemiChainContext } from 'context/hemiChainContext'
import { hemiMainnet } from 'networks/hemiMainnet'
import { hemiTestnet } from 'networks/hemiTestnet'
import { useContext, useMemo } from 'react'

import { useNetworkType } from './useNetworkType'

export const useHemi = function () {
  const pinnedChain = useContext(HemiChainContext)
  const [type] = useNetworkType()
  return useMemo(
    () => pinnedChain ?? (type === 'testnet' ? hemiTestnet : hemiMainnet),
    [pinnedChain, type],
  )
}
