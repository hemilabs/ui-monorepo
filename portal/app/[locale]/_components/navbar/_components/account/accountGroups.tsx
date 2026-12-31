import { useAccounts } from 'hooks/useAccounts'
import { type ReactNode } from 'react'
import { useTranslations } from 'use-intl'
import { formatBtcAddress, formatEvmAddress } from 'utils/format'
import { walletIsConnected } from 'utils/wallet'

import { BuildInfo } from '../help/buildInfo'
import { GroupItems, GroupTitle } from '../panelGroup'

import { WalletRow } from './walletRow'

type Props = {
  close: VoidFunction
  language: ReactNode
  legal: ReactNode
}

export const AccountGroups = function ({ close, language, legal }: Props) {
  const t = useTranslations()
  const { btcAddress, btcWalletStatus, evmAddress, evmWalletStatus } =
    useAccounts()

  const btcWalletAddress =
    walletIsConnected(btcWalletStatus) && btcAddress
      ? formatBtcAddress(btcAddress)
      : undefined
  const evmWalletAddress =
    walletIsConnected(evmWalletStatus) && evmAddress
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
          walletType="evm"
        />
        <WalletRow
          address={btcWalletAddress}
          close={close}
          text={t('connect-wallets.btc-wallet')}
          walletType="btc"
        />
      </GroupItems>
      <GroupTitle text={t('navbar.settings')} />
      <GroupItems>
        {language}
        {legal}
      </GroupItems>
      <BuildInfo />
    </>
  )
}
