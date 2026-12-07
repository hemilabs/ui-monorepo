import { MoreIcon } from 'components/icons/moreIcon'
import { useNetworkType } from 'hooks/useNetworkType'
import { useTranslations } from 'use-intl'

import { BitcoinKitLink } from './bitcoinKitLink'
import { DocsLink } from './docsLink'
import { HemiExplorerLink } from './hemiExplorerLink'
import { HemiStatusLink } from './hemiStatusLink'
import { NavFlyout } from './navFlyout'
import { NetworkSwitch } from './networkSwitch'
import { GroupItems, GroupTitle } from './panelGroup'
import { SocialLinks } from './socialLinks'
import { TokenAddressesLink } from './tokenAddressesLink'
import { TutorialsLink } from './tutorialsLink'

export const MorePanel = function () {
  const t = useTranslations('navbar')
  const [networkType] = useNetworkType()

  return (
    // Remounting on a network switch closes the panel: mainnet-only rows move More.
    <NavFlyout
      icon={
        <div className="w-4">
          <MoreIcon />
        </div>
      }
      key={networkType}
      text={t('more')}
    >
      {close => (
        <>
          <GroupTitle text={t('help-group')} />
          <GroupItems>
            <TutorialsLink onClick={close} />
            <TokenAddressesLink onClick={close} />
          </GroupItems>
          <GroupTitle text={t('network')} />
          <GroupItems>
            <HemiExplorerLink />
            <HemiStatusLink />
            <NetworkSwitch />
          </GroupItems>
          <GroupTitle text={t('build')} />
          <GroupItems>
            <BitcoinKitLink />
            <DocsLink />
          </GroupItems>
          <GroupTitle text={t('community')} />
          <div className="flex w-full items-center justify-between px-3 py-2">
            <SocialLinks />
          </div>
        </>
      )}
    </NavFlyout>
  )
}
