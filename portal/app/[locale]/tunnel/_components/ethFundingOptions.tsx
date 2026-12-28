import { type FetchStatus } from '@tanstack/react-query'
import { ExternalLink } from 'components/externalLink'
import { type InputError } from 'components/tokenInput/utils'
import { mainnet } from 'networks/mainnet'
import { useTranslations } from 'use-intl'

type Props = {
  balanceFetchStatus: FetchStatus
  balanceLoaded: boolean
  chainId: number
  errorKey: InputError | undefined
  isMainnet: boolean
  isNative: boolean
  isPlaceholderData: boolean
}

export const EthFundingOptions = function ({
  balanceFetchStatus,
  balanceLoaded,
  chainId,
  errorKey,
  isMainnet,
  isNative,
  isPlaceholderData,
}: Props) {
  const t = useTranslations('tunnel-page.form.eth-funding')
  if (
    import.meta.env.VITE_BITPONT_FUNDING !== 'true' ||
    !isMainnet ||
    !isNative ||
    chainId !== mainnet.id ||
    !balanceLoaded ||
    balanceFetchStatus !== 'idle' ||
    isPlaceholderData ||
    errorKey !== 'insufficient-balance'
  ) {
    return null
  }

  return (
    <details className="px-4 pt-3 text-sm">
      <summary className="cursor-pointer">{t('title')}</summary>
      <p className="my-2">{t('notice')}</p>
      <div className="flex flex-col items-start gap-2">
        <ExternalLink
          className="underline"
          href="https://www.bitpont.com/bridge/polygon/usdc/ethereum/eth/#bridgeTicket"
        >
          {t('polygon')}
        </ExternalLink>
        <ExternalLink
          className="underline"
          href="https://www.bitpont.com/bridge/arbitrum/usdc/ethereum/eth/#bridgeTicket"
        >
          {t('arbitrum')}
        </ExternalLink>
      </div>
    </details>
  )
}
