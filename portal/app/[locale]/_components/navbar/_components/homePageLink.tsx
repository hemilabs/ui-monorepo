import { HomeIcon } from 'components/icons/homeIcon'
import { useTranslations } from 'use-intl'

import { ItemLink } from './itemLink'

const Icon = () => <HomeIcon className="size-full md:size-4" />

export const HomePageLink = function () {
  const t = useTranslations('navbar')

  return (
    <ItemLink event="nav - home" href="/" icon={<Icon />} text={t('home')} />
  )
}
