import { type ReactNode } from 'react'
import { useTranslations } from 'use-intl'

import { BitcoinKitLink } from './bitcoinKitLink'
import { DocsLink } from './docsLink'
import { HemiExplorerLink } from './hemiExplorerLink'
import { HemiStatusLink } from './hemiStatusLink'
import { GroupItems, GroupTitle } from './panelGroup'
import { SocialLinks } from './socialLinks'
import { TokenAddressesLink } from './tokenAddressesLink'
import { TutorialsLink } from './tutorialsLink'

type Props = {
  close: VoidFunction
  network: ReactNode
}

export const MoreGroups = function ({ close, network }: Props) {
  const t = useTranslations('navbar')
  return (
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
        {network}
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
  )
}
