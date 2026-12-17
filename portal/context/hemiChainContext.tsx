import { createContext, type ReactNode } from 'react'
import { type Chain } from 'viem'

export const HemiChainContext = createContext<Chain | undefined>(undefined)

export const HemiChainProvider = ({
  chain,
  children,
}: {
  chain: Chain
  children: ReactNode
}) => (
  <HemiChainContext.Provider value={chain}>
    {children}
  </HemiChainContext.Provider>
)
