import { NetworkStatusIcon } from 'components/icons/networkStatusIcon'
import { useTranslations } from 'use-intl'

import { ItemLink } from './itemLink'

export const HemiStatusLink = function () {
  const t = useTranslations('navbar')

  return (
    <ItemLink
      event="nav - network status"
      href="https://hemistatus.com"
      icon={
        <div className="w-3">
          <NetworkStatusIcon />
        </div>
      }
      text={t('network-status')}
    />
  )
}
