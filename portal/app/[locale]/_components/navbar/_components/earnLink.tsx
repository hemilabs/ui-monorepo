import { Badge } from 'components/badge'
import { HemiEarnIcon } from 'components/icons/hemiEarnIcon'
import { VetroLogo } from 'components/icons/vetroLogo'
import { useTranslations } from 'use-intl'

import { ItemLink } from './itemLink'

export const EarnLink = function () {
  const t = useTranslations('navbar')

  return (
    <ItemLink
      event="nav - hemi earn"
      href="/hemi-earn"
      icon={<HemiEarnIcon />}
      rightSection={
        <div className="ml-auto flex items-center">
          <Badge size="small" variant="primaryB">
            <span>
              {t.rich('by-vetro', {
                logo: () => <VetroLogo className="inline h-2 w-auto" />,
              })}
            </span>
          </Badge>
        </div>
      }
      text={t('earn')}
    />
  )
}
