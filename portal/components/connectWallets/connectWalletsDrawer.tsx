import { DrawerParagraph, DrawerTopSection } from 'components/drawer'
import { type WalletType } from 'context/connectWalletDrawerContext'
import { useState } from 'react'
import { useTranslations } from 'use-intl'

import { BtcWallet } from './wallets/btcWallet'
import { EvmWallet } from './wallets/evmWallet'

type Props = {
  closeDrawer: VoidFunction
  walletType: WalletType | undefined
}

export const ConnectWalletsDrawer = function ({
  closeDrawer,
  walletType,
}: Props) {
  const t = useTranslations()
  const [openWallets, setOpenWallets] = useState({
    btc: walletType !== 'evm',
    evm: walletType !== 'btc',
  })

  const toggle = (type: WalletType) =>
    setOpenWallets(prev => ({ ...prev, [type]: !prev[type] }))

  return (
    <div className="drawer-content !min-h-full sm:pb-6 md:max-w-md">
      <div className="mb-3 flex flex-col gap-y-3">
        <DrawerTopSection
          heading={t('common.connect-wallets')}
          onClose={closeDrawer}
        />
        <div className="mt-5">
          <EvmWallet isOpen={openWallets.evm} onToggle={() => toggle('evm')} />
        </div>
        <BtcWallet isOpen={openWallets.btc} onToggle={() => toggle('btc')} />
        <DrawerParagraph>
          {t('connect-wallets.btc-wallet-requirement')}
        </DrawerParagraph>
      </div>
    </div>
  )
}
