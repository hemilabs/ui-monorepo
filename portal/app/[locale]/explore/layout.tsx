import { useDocumentTitle } from 'hooks/useDocumentTitle'
import { Outlet } from 'react-router'
import { useTranslations } from 'use-intl'

export const ExploreLayout = function () {
  const t = useTranslations()

  useDocumentTitle(`${t('explore.heading')} | ${t('metadata.title')}`)

  return <Outlet />
}
