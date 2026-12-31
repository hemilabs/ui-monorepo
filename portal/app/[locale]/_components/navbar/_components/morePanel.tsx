import { MoreIcon } from 'components/icons/moreIcon'
import { useNetworkType } from 'hooks/useNetworkType'
import { useTranslations } from 'use-intl'

import { MoreGroups } from './moreGroups'
import { NavFlyout } from './navFlyout'
import { NetworkSwitch } from './networkSwitch'

export const MorePanel = function () {
  const t = useTranslations('navbar')
  const [networkType] = useNetworkType()

  return (
    // Remounting on a network switch closes the panel: mainnet-only rows move More.
    <NavFlyout
      icon={
        <div className="w-4">
          <MoreIcon />
        </div>
      }
      key={networkType}
      text={t('more')}
    >
      {close => <MoreGroups close={close} network={<NetworkSwitch />} />}
    </NavFlyout>
  )
}
