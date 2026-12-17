import { featureFlags } from 'app/featureFlags'
import { ReactNode } from 'react'

import { Badge } from '../badge'
import { HomeLink } from '../homeLink'

import { AccountPanel } from './_components/account/accountPanel'
import { EarnLink } from './_components/earnLink'
import { ExploreLink } from './_components/exploreLink'
import { GetStarted } from './_components/getStarted'
import { HomePageLink } from './_components/homePageLink'
import { MorePanel } from './_components/morePanel'
import { StakeLink } from './_components/stakeLink'
import { TunnelLink } from './_components/tunnelLink'
import { Tvl } from './_components/tvl'
import { VideoAsset } from './_components/videoAsset'

const Separator = () => <div className="my-1 h-px w-full bg-neutral-100" />

const PaddedListItem = ({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) => <li className={`[&>div]:px-2 ${className}`}>{children}</li>

export const NavbarDesktop = () => (
  <div className="relative flex h-full w-54 flex-col justify-between overflow-x-hidden bg-white pt-3">
    <div className="mb-6 flex items-center justify-between px-3">
      <div className="ml-2 flex items-center justify-start gap-x-2">
        <HomeLink variant="full" />
        <Badge />
      </div>
    </div>
    <ul className="z-10 flex h-full flex-col gap-y-0.5 overflow-y-auto overflow-x-hidden [&>li:not(.no-padding)]:px-3">
      <PaddedListItem>
        <HomePageLink />
      </PaddedListItem>
      <PaddedListItem>
        <StakeLink />
      </PaddedListItem>
      {featureFlags.enableHemiEarnPage && (
        <PaddedListItem>
          <EarnLink />
        </PaddedListItem>
      )}
      <PaddedListItem>
        <TunnelLink />
      </PaddedListItem>
      <PaddedListItem>
        <ExploreLink />
      </PaddedListItem>
      <PaddedListItem>
        <Separator />
      </PaddedListItem>
      <PaddedListItem>
        <MorePanel />
      </PaddedListItem>
    </ul>
    <div className="relative w-full px-3">
      <ul className="flex flex-col">
        <li className="no-padding relative mt-auto">
          <VideoAsset />
        </li>
        <li className="mt-auto">
          <div className="mx-4 mb-4 md:mx-0 md:mb-0">
            <GetStarted />
          </div>
        </li>
        <li>
          <Tvl />
        </li>
        <PaddedListItem>
          <Separator />
        </PaddedListItem>
        <PaddedListItem className="mb-3">
          <AccountPanel />
        </PaddedListItem>
      </ul>
    </div>
  </div>
)
