import { WalletMiniIcon } from 'components/icons/walletMiniIcon'
import { type WalletType } from 'context/connectWalletDrawerContext'
import { useDrawerContext } from 'hooks/useDrawerContext'
import { useUmami } from 'hooks/useUmami'
import { useTranslations } from 'use-intl'

import { PanelButton } from './panelButton'

type Props = {
  address: string | undefined
  close: VoidFunction
  text: string
  walletType: WalletType
}

export const WalletRow = function ({
  address,
  close,
  text,
  walletType,
}: Props) {
  const { openDrawer } = useDrawerContext()
  const { track } = useUmami()
  const t = useTranslations('navbar')

  const onClick = function () {
    close()
    openDrawer(walletType)
    track?.('connect wallets')
  }

  return (
    <PanelButton
      icon={<WalletMiniIcon className="text-neutral-400" />}
      onClick={onClick}
      rightSection={
        address ? (
          <span className="text-neutral-950">{address}</span>
        ) : (
          <span className="text-orange-600">{t('connect')}</span>
        )
      }
      text={text}
    />
  )
}
