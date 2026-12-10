import { SparkleIcon } from 'components/icons/sparkleIcon'
import { useTranslations } from 'use-intl'

import { ItemLink } from './itemLink'

const EarnIcon = () => (
  <SparkleIcon
    className="size-full text-neutral-400 md:size-4"
    viewBox="0 0 16 16"
  />
)

export const EarnLink = function () {
  const t = useTranslations('navbar')

  return (
    <ItemLink
      event="nav - hemi stake"
      href="/hemi-stake"
      icon={<EarnIcon />}
      text={t('earn')}
    />
  )
}
