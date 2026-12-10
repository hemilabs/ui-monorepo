import { PageLayout } from 'components/pageLayout'
import { PageTitle } from 'components/pageTitle'
import { useDocumentTitle } from 'hooks/useDocumentTitle'
import { type ReactNode } from 'react'
import { useTranslations } from 'use-intl'

import { GoToCards } from './_components/home/goToCards'
import { HemiInNumbers } from './_components/home/hemiInNumbers'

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

export const HomePage = function () {
  const t = useTranslations()

  useDocumentTitle(`${t('home.heading')} | ${t('metadata.title')}`)

  return (
    <PageLayout variant="wide">
      <div className="flex flex-col gap-y-7">
        <PageTitle subtitle={t('home.sub-heading')} title={t('home.heading')} />
        <Section title={t('home.sections.numbers')}>
          <HemiInNumbers />
        </Section>
        <Section title={t('home.sections.go-to')}>
          <GoToCards />
        </Section>
      </div>
    </PageLayout>
  )
}
