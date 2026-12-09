import { getInterportUrl } from 'utils/partnerBridgeUrls'
import { Chain } from 'viem'

import { PartnerImage } from './partnerImage'
import { PartnerLink } from './partnerLink'
import interportLogo from './partnerLogos/interport.svg'

type Props = {
  fromChainId: Chain['id']
  toChainId: Chain['id']
}

export const Interport = ({ fromChainId, toChainId }: Props) => (
  <PartnerLink
    icon={<PartnerImage alt="Interport logo" src={interportLogo} />}
    partner="interport"
    text="Interport"
    url={getInterportUrl({ fromChainId, toChainId })}
  />
)
