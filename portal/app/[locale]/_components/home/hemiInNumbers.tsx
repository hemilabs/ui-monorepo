import { TotalStaked } from 'app/[locale]/hemi-stake/_components/totalStaked'
import { WalletsStaking } from 'app/[locale]/hemi-stake/_components/walletsStaking'
import { DollarSignIcon } from 'components/icons/dollarSignIcon'
import { HemiSymbol } from 'components/icons/hemiSymbol'
import { StatCard } from 'components/statCard'
import { hemi } from 'hemi-viem'
import { useFormat } from 'hooks/useFormat'
import { getHemiToken } from 'hooks/useHemiToken'
import { useTokenPrices } from 'hooks/useTokenPrices'
import { useTvl } from 'hooks/useTvl'
import { useTranslations } from 'use-intl'
import { isDataUnavailable } from 'utils/queryStatus'
import { getTokenPrice } from 'utils/token'

const hemiToken = getHemiToken(hemi.id)

const Tvl = function () {
  const { data, fetchStatus, isPending, status } = useTvl()
  const { formatCompactFiat } = useFormat()
  const t = useTranslations('navbar')

  const isUnavailable = isDataUnavailable({ fetchStatus, status })

  return (
    <StatCard
      icon={<DollarSignIcon className="text-orange-600" />}
      isError={isUnavailable && data === undefined}
      isLoading={isPending && !isUnavailable}
      label={t('tvl')}
      value={data !== undefined ? formatCompactFiat(data) : null}
    />
  )
}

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
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 xl:grid-cols-4 [&>.card-container]:min-w-0">
    <Tvl />
    <HemiPrice />
    <TotalStaked />
    <WalletsStaking />
  </div>
)
