import { DocsIcon } from 'components/icons/docsIcon'
import { useTranslations } from 'use-intl'

import { ItemLink } from './itemLink'

export const DocsLink = function () {
  const t = useTranslations('navbar')

  return (
    <ItemLink
      event="nav - docs"
      href="https://docs.hemi.xyz"
      icon={
        <div className="w-3">
          <DocsIcon />
        </div>
      }
      text={t('docs')}
    />
  )
}
