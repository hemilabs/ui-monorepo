import { StakeIcon } from 'components/icons/stakeIcon'
import { useTranslations } from 'use-intl'

import { ItemLink } from './itemLink'

export const StakeLink = function () {
  const t = useTranslations('navbar')

  return (
    <ItemLink
      event="nav - hemi stake"
      href="/hemi-stake"
      icon={<StakeIcon />}
      text={t('stake')}
    />
  )
}
