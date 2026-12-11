import { TotalStaked } from 'app/[locale]/hemi-stake/_components/totalStaked'
import { WalletsStaking } from 'app/[locale]/hemi-stake/_components/walletsStaking'
import { HemiSymbol } from 'components/icons/hemiSymbol'
import { StatCard } from 'components/statCard'
import { hemi } from 'hemi-viem'
import { useFormat } from 'hooks/useFormat'
import { getHemiToken } from 'hooks/useHemiToken'
import { useTokenPrices } from 'hooks/useTokenPrices'
import { useTranslations } from 'use-intl'
import { isDataUnavailable } from 'utils/queryStatus'
import { getTokenPrice } from 'utils/token'

const hemiToken = getHemiToken(hemi.id)

const HemiPrice = function () {
  const { data, fetchStatus, isPending, status } = useTokenPrices()
  const { formatTokenPrice } = useFormat()
  const t = useTranslations('home')

  const quoted = getTokenPrice(hemiToken, data)
  const price = quoted === '0' ? undefined : quoted
  const isUnavailable = isDataUnavailable({ fetchStatus, status })

  return (
    <StatCard
      icon={<HemiSymbol height={16} width={16} />}
      isError={price === undefined && (isUnavailable || !isPending)}
      isLoading={isPending && !isUnavailable}
      label={t('hemi-price')}
      value={price !== undefined ? formatTokenPrice(price) : null}
    />
  )
}

export const HemiInNumbers = () => (
  <div className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-3 [&>.card-container:first-child]:col-span-2 lg:[&>.card-container:first-child]:col-span-1 [&>.card-container]:min-w-0">
    <TotalStaked />
    <HemiPrice />
    <WalletsStaking />
  </div>
)
