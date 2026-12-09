import { WarningIcon } from 'components/icons/warningIcon'
import { PageLayout } from 'components/pageLayout'
import { PageTitle } from 'components/pageTitle'
import { useNetworkType } from 'hooks/useNetworkType'
import { type ReactNode } from 'react'
import { useTranslations } from 'use-intl'

import { AppCard } from './_components/appCard'
import { DemoCard } from './_components/demoCard'
import bitcoinKitImg from './_images/bitcoin_kit_large.png'
import bitcoinKitIcon from './_images/bitcoin_kit_small.svg'
import demosImg from './_images/demos_large.png'
import demosIcon from './_images/demos_small.png'
import pureFinanceImg from './_images/pure_finance_large.png'
import pureFinanceIcon from './_images/pure_finance_small.svg'
import { partnerBridges } from './_utils/partnerBridges'
import { swapApps } from './_utils/swapApps'

const Section = ({
  children,
  title,
}: {
  children: ReactNode
  title: string
}) => (
  <section className="flex flex-col gap-y-3">
    <h3>{title}</h3>
    {children}
  </section>
)

const AppList = ({ children }: { children: ReactNode }) => (
  <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
    {children}
  </ul>
)

export const ExplorePage = function () {
  const t = useTranslations('explore')
  const [networkType] = useNetworkType()

  return (
    <PageLayout variant="wide">
      <div className="flex flex-col gap-y-7">
        <PageTitle
          subtitle={t(
            networkType === 'mainnet' ? 'sub-heading' : 'sub-heading-testnet',
          )}
          title={t('heading')}
        />
        {networkType === 'mainnet' && (
          <>
            <Section title={t('sections.swap')}>
              <AppList>
                {swapApps.map(({ category, event, href, logo, name }) => (
                  <li key={name}>
                    <AppCard
                      category={t(`categories.${category}`)}
                      event={event}
                      href={href}
                      logo={logo}
                      name={name}
                    />
                  </li>
                ))}
              </AppList>
            </Section>
            <Section title={t('sections.bridges')}>
              <AppList>
                {partnerBridges.map(({ href, logo, name, partner }) => (
                  <li key={name}>
                    <AppCard
                      category={t('categories.partner-bridge')}
                      event="partner bridge"
                      eventData={{ partner }}
                      href={href}
                      logo={logo}
                      name={name}
                    />
                  </li>
                ))}
              </AppList>
              <p className="flex items-center gap-x-1 text-sm text-neutral-500">
                <WarningIcon className="shrink-0" />
                {t('use-at-your-own-risk')}
              </p>
            </Section>
          </>
        )}
        <Section title={t('sections.demos')}>
          <div className="flex flex-col flex-wrap gap-x-6 gap-y-4 md:flex-row md:gap-y-6">
            <DemoCard
              altText="DEMOS - Biometric Verification"
              bgImage={demosImg}
              event="ecosystem - DEMOS"
              heading={t('demos.heading')}
              headingColor="white"
              // Same url for both Mainnet and Testnet
              href="https://app.demos.global/"
              icon={demosIcon}
              subHeading={t('demos.sub-heading')}
              subHeadingColor="white"
            />
            <DemoCard
              altText="Bitcoin Kit Demo"
              bgImage={bitcoinKitImg}
              event="ecosystem - bitcoinkit"
              heading={t('bitcoin-kit.heading')}
              headingColor="black"
              href={`https://bitcoin-kit.hemi.xyz/code-editor?networkType=${networkType}`}
              icon={bitcoinKitIcon}
              subHeading={t('bitcoin-kit.sub-heading')}
              subHeadingColor="gray"
            />
            <DemoCard
              altText="pure finance"
              bgImage={pureFinanceImg}
              event="ecosystem - pure finance"
              heading={t('purefinance.heading')}
              headingColor="black"
              href="https://pure.finance"
              icon={pureFinanceIcon}
              subHeading={t('purefinance.sub-heading')}
              subHeadingColor="gray"
            />
          </div>
        </Section>
      </div>
    </PageLayout>
  )
}
