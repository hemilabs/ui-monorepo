import { MoreIcon } from 'components/icons/moreIcon'
import { useNetworkType } from 'hooks/useNetworkType'
import { type ReactNode } from 'react'
import { useTranslations } from 'use-intl'

import { BitcoinKitLink } from './bitcoinKitLink'
import { DocsLink } from './docsLink'
import { HemiExplorerLink } from './hemiExplorerLink'
import { HemiStatusLink } from './hemiStatusLink'
import { NavFlyout } from './navFlyout'
import { NetworkSwitch } from './networkSwitch'
import { SocialLinks } from './socialLinks'

const GroupTitle = ({ text }: { text: string }) => (
  <div className="w-full px-3 py-2">
    <span className="text-sm font-medium text-neutral-500">{text}</span>
  </div>
)

const GroupItems = ({ children }: { children: ReactNode }) => (
  <div className="w-full *:w-full *:px-3 *:py-2 [&_a]:w-full">{children}</div>
)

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
    </NavFlyout>
  )
}
