import { featureFlags } from 'app/featureFlags'
import { useDrawerAnimatedClose } from 'components/drawer'
import { LanguageIcon } from 'components/icons/languageIcon'
import { LegalIcon } from 'components/icons/legalIcon'
import { MoreIcon } from 'components/icons/moreIcon'
import { NetworkIcon } from 'components/icons/networkIcon'
import { UserIcon } from 'components/icons/userIcon'
import { ScrollFadeArea } from 'components/scrollFadeArea'
import { useNetworkType } from 'hooks/useNetworkType'
import { getLocalizedLocaleName } from 'i18n/routing'
import { type ReactNode, useState } from 'react'
import { useLocale, useTranslations } from 'use-intl'

import { Badge } from '../badge'
import { HomeLink } from '../homeLink'

import { AccountGroups } from './_components/account/accountGroups'
import { EarnLink } from './_components/earnLink'
import { ExploreLink } from './_components/exploreLink'
import { GetStarted } from './_components/getStarted'
import { HomePageLink } from './_components/homePageLink'
import { LanguageOptions } from './_components/languageOptions'
import { LegalLinks } from './_components/legalLinks'
import { MoreGroups } from './_components/moreGroups'
import { NetworkList } from './_components/networkList'
import { GroupItems } from './_components/panelGroup'
import { StakeLink } from './_components/stakeLink'
import {
  CloseMenuButton,
  SubScreenButton,
  SubScreenHeader,
} from './_components/subScreen'
import { TunnelLink } from './_components/tunnelLink'
import { Tvl } from './_components/tvl'

const parentScreens = {
  account: 'main',
  language: 'account',
  legal: 'account',
  more: 'main',
  network: 'more',
} as const

type SubScreen = keyof typeof parentScreens
type Screen = SubScreen | 'main'

const ListItem = ({ children }: { children: ReactNode }) => (
  <li className="[&>div]:px-3">{children}</li>
)

const MainScreen = function ({ open }: { open: (screen: Screen) => void }) {
  const t = useTranslations('navbar')
  return (
    <div className="flex h-full flex-col">
      <div className="mb-6 flex items-center px-3">
        <div className="flex items-center gap-x-2">
          <HomeLink variant="full" />
          <Badge />
        </div>
        <CloseMenuButton />
      </div>
      <ul className="flex flex-col gap-y-0.5">
        <ListItem>
          <HomePageLink />
        </ListItem>
        <ListItem>
          <StakeLink />
        </ListItem>
        {featureFlags.enableHemiEarnPage && (
          <ListItem>
            <EarnLink />
          </ListItem>
        )}
        <ListItem>
          <TunnelLink />
        </ListItem>
        <ListItem>
          <ExploreLink />
        </ListItem>
      </ul>
      <div className="my-3 h-px w-full bg-neutral-100" />
      <GroupItems>
        <SubScreenButton
          icon={
            <div className="w-4">
              <MoreIcon />
            </div>
          }
          onClick={() => open('more')}
          text={t('more')}
        />
        <SubScreenButton
          icon={<UserIcon />}
          onClick={() => open('account')}
          text={t('account')}
        />
      </GroupItems>
      <div className="mt-auto flex flex-col gap-y-5 px-3 pt-6 [&_a]:w-full">
        <GetStarted />
        <Tvl />
      </div>
    </div>
  )
}

const SubScreenContent = function ({
  close,
  open,
  screen,
}: {
  close: VoidFunction
  open: (screen: Screen) => void
  screen: SubScreen
}) {
  const locale = useLocale()
  const t = useTranslations('navbar')
  const [networkType] = useNetworkType()

  const screens = {
    account: {
      content: (
        <AccountGroups
          close={close}
          language={
            <SubScreenButton
              event="nav - language"
              icon={<LanguageIcon />}
              onClick={() => open('language')}
              text={t('help.language')}
              value={getLocalizedLocaleName(locale)}
            />
          }
          legal={
            <SubScreenButton
              event="nav - legal and privacy"
              icon={<LegalIcon />}
              onClick={() => open('legal')}
              text={t('help.legal-and-privacy')}
            />
          }
        />
      ),
      title: t('account'),
    },
    language: { content: <LanguageOptions />, title: t('help.language') },
    legal: { content: <LegalLinks />, title: t('help.legal-and-privacy') },
    more: {
      content: (
        <MoreGroups
          close={close}
          network={
            <SubScreenButton
              icon={
                <div className="w-3">
                  <NetworkIcon />
                </div>
              }
              onClick={() => open('network')}
              text={t('network')}
              value={networkType}
            />
          }
        />
      ),
      title: t('more'),
    },
    network: { content: <NetworkList />, title: t('network') },
  }

  return (
    <>
      <SubScreenHeader
        onBack={() => open(parentScreens[screen])}
        title={screens[screen].title}
      />
      {screens[screen].content}
    </>
  )
}

const screenAnimationClassName = {
  back: 'animate-menu-from-left',
  forward: 'animate-menu-from-right',
} as const

const isBack = (from: Screen, to: Screen) =>
  from !== 'main' && parentScreens[from] === to

export const NavbarDrawer = function () {
  const [{ direction, screen }, setNavigation] = useState<{
    direction?: keyof typeof screenAnimationClassName
    screen: Screen
  }>({ screen: 'main' })
  const close = useDrawerAnimatedClose()!

  const open = (next: Screen) =>
    setNavigation(current => ({
      direction: isBack(current.screen, next) ? 'back' : 'forward',
      screen: next,
    }))

  return (
    <div className="flex h-90dvh flex-col overflow-x-hidden bg-white pb-14 sm:pb-0 md:h-full md:w-96">
      <div
        className={`flex min-h-0 flex-1 flex-col motion-reduce:animate-none ${
          direction ? screenAnimationClassName[direction] : ''
        }`}
        key={screen}
      >
        <ScrollFadeArea className="px-5 py-6">
          {screen === 'main' ? (
            <MainScreen open={open} />
          ) : (
            <SubScreenContent close={close} open={open} screen={screen} />
          )}
        </ScrollFadeArea>
      </div>
    </div>
  )
}
