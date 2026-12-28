import { BtcWalletContext } from './btcWalletContext'
import { EvmWalletContext } from './evmWalletContext'

type Props = {
  children: React.ReactNode
}

export const WalletsContext = ({ children }: Props) => (
  <EvmWalletContext>
    <BtcWalletContext>{children}</BtcWalletContext>
  </EvmWalletContext>
)
