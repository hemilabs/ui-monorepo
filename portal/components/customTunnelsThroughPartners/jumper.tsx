import { Token } from 'types/token'
import { useTranslations } from 'use-intl'
import { getJumperUrl } from 'utils/partnerBridgeUrls'

import { PartnerImage } from './partnerImage'
import { PartnerLink } from './partnerLink'
import jumperLogo from './partnerLogos/jumper.svg'

type Props = {
  fromToken: Token
  label?: string
  toToken: Token
}

export const Jumper = function ({ fromToken, label, toToken }: Props) {
  const t = useTranslations('tunnel-page.tunnel-partners')

  return (
    <PartnerLink
      icon={<PartnerImage alt="Jumper logo" src={jumperLogo} />}
      partner="jumper"
      text={label ?? t('tunnel-with-our-partner', { partner: 'Jumper' })}
      url={getJumperUrl({ fromToken, toToken })}
    />
  )
}
