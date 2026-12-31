import interportLogo from 'components/customTunnelsThroughPartners/partnerLogos/interport.svg'
import jumperLogo from 'components/customTunnelsThroughPartners/partnerLogos/jumper.svg'
import stargateLogo from 'components/customTunnelsThroughPartners/partnerLogos/stargate.svg'
import { hemiMainnet } from 'networks/hemiMainnet'
import { mainnet } from 'networks/mainnet'
import { getNativeToken } from 'utils/nativeToken'
import {
  getInterportUrl,
  getJumperUrl,
  getStargateUrl,
} from 'utils/partnerBridgeUrls'

const fromToken = getNativeToken(mainnet.id)
const toToken = getNativeToken(hemiMainnet.id)

export const partnerBridges = [
  {
    href: getStargateUrl({
      fromChain: mainnet,
      fromToken,
      toChain: hemiMainnet,
      toToken,
    }),
    logo: stargateLogo,
    name: 'Stargate',
    partner: 'stargate',
  },
  {
    href: getJumperUrl({ fromToken, toToken }),
    logo: jumperLogo,
    name: 'Jumper',
    partner: 'jumper',
  },
  {
    href: getInterportUrl({
      fromChainId: mainnet.id,
      toChainId: hemiMainnet.id,
    }),
    logo: interportLogo,
    name: 'Interport',
    partner: 'interport',
  },
]
