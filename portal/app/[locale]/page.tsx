import { PageLayout } from 'components/pageLayout'
import { PageTitle } from 'components/pageTitle'
import { HemiChainProvider } from 'context/hemiChainContext'
import { useDocumentTitle } from 'hooks/useDocumentTitle'
import { hemiMainnet } from 'networks/hemiMainnet'
import { type ReactNode } from 'react'
import { useTranslations } from 'use-intl'

import { FullAnalyticsLink } from './_components/home/fullAnalyticsLink'
import { GoToCards } from './_components/home/goToCards'
import { HemiInNumbers } from './_components/home/hemiInNumbers'
import { YourStake } from './_components/home/yourStake'
import { ClaimDrawers } from './hemi-stake/_components/stakeDrawers'
import { StakingDashboardProvider } from './hemi-stake/_context/stakingDashboardContext'

const Section = ({
  action,
  children,
  title,
}: {
  action?: ReactNode
  children: ReactNode
  title: string
}) => (
  <section className="flex flex-col gap-y-3">
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <h3>{title}</h3>
      {action}
    </div>
    {children}
  </section>
)

export const HomePage = function () {
  const t = useTranslations()

  useDocumentTitle(`${t('home.heading')} | ${t('metadata.title')}`)

  return (
    <PageLayout variant="wide">
      <div className="flex flex-col gap-y-7">
        <PageTitle subtitle={t('home.sub-heading')} title={t('home.heading')} />
        <HemiChainProvider chain={hemiMainnet}>
          <StakingDashboardProvider>
            <ClaimDrawers />
            <YourStake />
          </StakingDashboardProvider>
        </HemiChainProvider>
        <Section
          action={<FullAnalyticsLink />}
          title={t('home.sections.numbers')}
        >
          <HemiInNumbers />
        </Section>
        <Section title={t('home.sections.go-to')}>
          <GoToCards />
        </Section>
      </div>
    </PageLayout>
  )
}
