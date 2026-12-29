import { Image } from 'components/image'
import { useBitcoin } from 'hooks/useBitcoin'
import { useNetworkType } from 'hooks/useNetworkType'
import { type Token } from 'types/token'
import { useTranslations } from 'use-intl'
import { isBtcNetworkId } from 'utils/chain'
import { getL1LogoURI } from 'utils/l1Logo'
import { getNativeToken } from 'utils/nativeToken'

import { CustomTokenLogo } from './customTokenLogo'
import { HemiSubLogo } from './hemiSubLogo'
import { BtcLogo } from './icons/btcLogo'

// Prefer ordering these by value rather than by key
/* eslint-disable sort-keys */
const sizeClassName = {
  xSmall: 'size-4',
  small: 'size-5',
  medium: 'size-6',
  large: 'size-8',
} as const
/* eslint-enable sort-keys */

type Size = keyof typeof sizeClassName

type Props = {
  size: Size
  token: Token
  version?: 'default' | 'L1'
}

// for hemi tokens, we add a hemi logo at the bottom right
export function TokenLogo({ size, token, version = 'default' }: Props) {
  const [networkType] = useNetworkType()
  const bitcoinChain = useBitcoin()
  const t = useTranslations('common')
  const bitcoinToken = getNativeToken(bitcoinChain.id)

  // BTC and tBTC have special logo rendering.
  // On Hemi (mainnet), only BTC uses the preset logo because tBTC represents a different token.
  // On Hemi Sepolia (testnet), both BTC and tBTC use the preset logo.
  const isTestnet = networkType === 'testnet'
  const isHemiBtc =
    token.extensions?.bridgeInfo?.[bitcoinToken.chainId]?.tokenAddress ===
    bitcoinToken.address
  if (isBtcNetworkId(token.chainId) || (isTestnet && isHemiBtc)) {
    return (
      <div className={`relative shrink-0 ${sizeClassName[size]}`}>
        <div className="flex size-full items-center justify-center">
          <BtcLogo className="size-full" />
        </div>
        {isTestnet && isHemiBtc && <HemiSubLogo size={size} token={token} />}
      </div>
    )
  }

  const logoURI = (version === 'L1' && getL1LogoURI(token)) || token.logoURI
  return logoURI ? (
    <div className={`relative shrink-0 ${sizeClassName[size]}`}>
      <Image
        alt={t('token-logo', { symbol: token.symbol })}
        className="w-full"
        height={20}
        src={logoURI}
        width={20}
      />
    </div>
  ) : (
    <div className={`relative shrink-0 ${sizeClassName[size]}`}>
      <CustomTokenLogo size={size} token={token} />
    </div>
  )
}
