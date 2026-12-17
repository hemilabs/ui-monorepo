import { createContext, ReactNode, useState } from 'react'

export type WalletType = 'btc' | 'evm'

type ConnectWalletDrawerContext = {
  closeDrawer: () => void
  isDrawerOpen: boolean
  openDrawer: (walletType?: WalletType) => void
  walletType: WalletType | undefined
}

export const ConnectWalletDrawerContext =
  createContext<ConnectWalletDrawerContext>({
    closeDrawer: () => undefined,
    isDrawerOpen: false,
    openDrawer: () => undefined,
    walletType: undefined,
  })

export const ConnectWalletDrawerProvider = function ({
  children,
}: {
  children: ReactNode
}) {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [walletType, setWalletType] = useState<WalletType>()

  const openDrawer = function (type?: WalletType) {
    setWalletType(type)
    setIsDrawerOpen(true)
  }
  const closeDrawer = () => setIsDrawerOpen(false)

  return (
    <ConnectWalletDrawerContext.Provider
      value={{ closeDrawer, isDrawerOpen, openDrawer, walletType }}
    >
      {children}
    </ConnectWalletDrawerContext.Provider>
  )
}
