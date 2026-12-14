import { BitcoinKitIcon } from 'components/icons/bitcoinKit'
import { useTranslations } from 'use-intl'

import { ItemLink } from './itemLink'

export const BitcoinKitLink = function () {
  const t = useTranslations('navbar')

  return (
    <ItemLink
      event="nav - hbk"
      href="https://docs.hemi.xyz/building-bitcoin-apps/hemi-bitcoin-kit-hbk"
      icon={
        <div className="w-3">
          <BitcoinKitIcon />
        </div>
      }
      text={t('bitcoinkit')}
    />
  )
}
