import { useAccount as useBtcAccount } from 'btc-wallet/hooks/useAccount'
import { LanguageIcon } from 'components/icons/languageIcon'
import { LegalIcon } from 'components/icons/legalIcon'
import { UserIcon } from 'components/icons/userIcon'
import { getLocalizedLocaleName } from 'i18n/routing'
import { useState } from 'react'
import { useLocale, useTranslations } from 'use-intl'
import { formatBtcAddress, formatEvmAddress } from 'utils/format'
import { walletIsConnected } from 'utils/wallet'
import { useAccount as useEvmAccount } from 'wagmi'

import { BuildInfo } from '../help/buildInfo'
import { LanguageList } from '../help/languageList'
import { LegalText } from '../help/legalText'
import { NavFlyout } from '../navFlyout'
import { GroupItems, GroupTitle } from '../panelGroup'

import { PanelSubmenu } from './panelSubmenu'
import { WalletRow } from './walletRow'

type Props = {
  close: VoidFunction
}

const AccountPanelContent = function ({ close }: Props) {
  const locale = useLocale()
  const [openSubmenu, setOpenSubmenu] = useState<string>()
  const t = useTranslations()
  const { address: btcAddress, status: btcStatus } = useBtcAccount()
  const { address: evmAddress, status: evmStatus } = useEvmAccount()

  const btcWalletAddress =
    walletIsConnected(btcStatus) && btcAddress
      ? formatBtcAddress(btcAddress)
      : undefined
  const evmWalletAddress =
    walletIsConnected(evmStatus) && evmAddress
      ? formatEvmAddress(evmAddress)
      : undefined

  return (
    <>
      <GroupTitle text={t('connect-wallets.wallets')} />
      <GroupItems>
        <WalletRow
          address={evmWalletAddress}
          close={close}
          text={t('connect-wallets.evm-wallet')}
        />
        <WalletRow
          address={btcWalletAddress}
          close={close}
          text={t('connect-wallets.btc-wallet')}
        />
      </GroupItems>
      <GroupTitle text={t('navbar.settings')} />
      <GroupItems>
        <PanelSubmenu
          event="nav - language"
          icon={<LanguageIcon />}
          id="language"
          openSubmenu={openSubmenu}
          setOpenSubmenu={setOpenSubmenu}
          text={t('navbar.help.language')}
          value={getLocalizedLocaleName(locale)}
        >
          <LanguageList />
        </PanelSubmenu>
        <PanelSubmenu
          event="nav - legal and privacy"
          icon={<LegalIcon />}
          id="legal"
          openSubmenu={openSubmenu}
          setOpenSubmenu={setOpenSubmenu}
          text={t('navbar.help.legal-and-privacy')}
        >
          <div className="p-3">
            <LegalText />
          </div>
        </PanelSubmenu>
      </GroupItems>
      <BuildInfo />
    </>
  )
}

export const AccountPanel = function () {
  const t = useTranslations('navbar')
  return (
    <NavFlyout icon={<UserIcon />} text={t('account')}>
      {close => <AccountPanelContent close={close} />}
    </NavFlyout>
  )
}
