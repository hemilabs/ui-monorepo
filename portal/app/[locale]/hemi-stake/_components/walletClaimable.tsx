import { Badge } from 'components/badge'
import { ErrorBoundary } from 'components/errorBoundary'
import { SparkleIcon } from 'components/icons/sparkleIcon'
import { StatBadgeSkeleton } from 'components/statBadgeSkeleton'
import { StatCard } from 'components/statCard'
import { TokenLogo } from 'components/tokenLogo'
import { Tooltip } from 'components/tooltip'
import { useFormat } from 'hooks/useFormat'
import { type TokenWithBalance } from 'types/token'
import { useTranslations } from 'use-intl'
import { calculateUsdValue } from 'utils/prices'

import { useWalletClaimable } from '../_hooks/useWalletClaimable'

import { RewardAmount } from './rewardsDisplay'

export const ClaimableFiat = function ({
  prices,
  tokens,
}: {
  prices: Record<string, string>
  tokens: TokenWithBalance[]
}) {
  const { formatCompactFiat } = useFormat()
  return <>{formatCompactFiat(Number(calculateUsdValue(tokens, prices)), 2)}</>
}

export const WalletClaimable = function () {
  const t = useTranslations('hemi-stake.stats')
  const { claimable, isError, isLoading, prices, withBalance } =
    useWalletClaimable()

  const renderBadge = function () {
    if (withBalance.length === 0) {
      return undefined
    }
    if (isLoading) {
      return <StatBadgeSkeleton size="xSmall" />
    }
    return (
      <Tooltip
        text={
          <div className="flex flex-col gap-y-1">
            {claimable.map(({ reward, token }) => (
              <RewardAmount key={reward.token} reward={reward} token={token} />
            ))}
          </div>
        }
        variant="rich"
      >
        <Badge size="small" variant="secondary">
          <span className="flex -space-x-1">
            {withBalance.map(token => (
              <span
                className="flex rounded-full ring-2 ring-neutral-50"
                key={token.address}
              >
                <TokenLogo size="xSmall" token={token} />
              </span>
            ))}
          </span>
          {t('claimable-tokens', { count: withBalance.length })}
        </Badge>
      </Tooltip>
    )
  }

  return (
    <StatCard
      badge={renderBadge()}
      icon={<SparkleIcon className="text-orange-600" />}
      isError={isError}
      isLoading={isLoading}
      label={t('your-claimable')}
      value={
        <ErrorBoundary fallback="-">
          <ClaimableFiat prices={prices ?? {}} tokens={withBalance} />
        </ErrorBoundary>
      }
    />
  )
}
