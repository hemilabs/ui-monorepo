import { Badge } from 'components/badge'
import { RenderFiatBalance } from 'components/fiatBalance'
import { ArrowGrowingIcon } from 'components/icons/arrowGrowingIcon'
import { StatBadgeSkeleton } from 'components/statBadgeSkeleton'
import { StatCard } from 'components/statCard'
import { hemi } from 'hemi-viem'
import { useFormat } from 'hooks/useFormat'
import { getHemiToken } from 'hooks/useHemiToken'
import { useTranslations } from 'use-intl'
import { isDataUnavailable } from 'utils/queryStatus'
import { formatUnits } from 'viem'

import { type StakeStats } from '../_fetchers/fetchStakeStats'
import { useStakeStats } from '../_hooks/useStakeStats'

const selectTotalStaked = (stats: StakeStats) => stats.totalStaked

// The stake stats API only serves mainnet
const token = getHemiToken(hemi.id)

export const TotalStaked = function () {
  const { formatCompactFiat, formatCompactFiatParts } = useFormat()
  const t = useTranslations('hemi-stake.stats')
  const { data, fetchStatus, isPending, status } =
    useStakeStats(selectTotalStaked)

  const isUnavailable = isDataUnavailable({ fetchStatus, status })

  const staked = BigInt(data ?? 0)

  const { number, suffix } = formatCompactFiatParts(
    Number(formatUnits(staked, token.decimals)),
  )

  const formatBadge = (amount: string) =>
    Number(amount) > 0 ? formatCompactFiat(Number(amount), 2) : '-'

  return (
    <StatCard
      badge={
        isPending && !isUnavailable ? (
          <StatBadgeSkeleton size="xSmall" />
        ) : (
          <Badge size="small" variant="secondary">
            <RenderFiatBalance
              balance={staked}
              customFormatter={formatBadge}
              fetchStatus={fetchStatus}
              queryStatus={status}
              token={token}
            />
          </Badge>
        )
      }
      icon={<ArrowGrowingIcon />}
      isError={isUnavailable && data === undefined}
      isLoading={isPending && !isUnavailable}
      label={t('total-staked')}
      value={`${number}${suffix} ${token.symbol}`}
    />
  )
}
