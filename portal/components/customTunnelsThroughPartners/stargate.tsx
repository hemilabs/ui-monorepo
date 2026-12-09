import { useChain } from 'hooks/useChain'
import { Token } from 'types/token'
import { useTranslations } from 'use-intl'
import { getStargateUrl } from 'utils/partnerBridgeUrls'

import { PartnerImage } from './partnerImage'
import { PartnerLink } from './partnerLink'
import stargateLogo from './partnerLogos/stargate.svg'

type Props = {
  fromToken: Token
  label?: string
  toToken: Token
}

export const Stargate = function ({ fromToken, label, toToken }: Props) {
  const t = useTranslations('tunnel-page.tunnel-partners')

  const fromChain = useChain(fromToken.chainId)
  const toChain = useChain(toToken.chainId)

  return (
    <PartnerLink
      icon={<PartnerImage alt="Stargate logo" src={stargateLogo} />}
      partner="stargate"
      text={label ?? t('tunnel-with-our-partner', { partner: 'Stargate' })}
      url={getStargateUrl({
        fromChain: fromChain!,
        fromToken,
        toChain: toChain!,
        toToken,
      })}
    />
  )
}
