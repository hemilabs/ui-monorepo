import { Badge } from 'components/badge'
import { RenderFiatBalance } from 'components/fiatBalance'
import { WalletIcon } from 'components/icons/walletIcon'
import { StatBadgeSkeleton } from 'components/statBadgeSkeleton'
import { StatCard } from 'components/statCard'
import { useFormat } from 'hooks/useFormat'
import { useTranslations } from 'use-intl'
import { formatUnits } from 'viem'

import { useWalletStaked } from '../_hooks/useWalletStaked'

export const StakedAmount = function () {
  const { formatCompactFiatParts } = useFormat()
  const { staked, token } = useWalletStaked()
  const { number, suffix } = formatCompactFiatParts(
    Number(formatUnits(staked, token.decimals)),
  )
  return <>{`${number}${suffix} ${token.symbol}`}</>
}

export const StakedFiatBadge = function () {
  const { formatCompactFiat } = useFormat()
  const { fetchStatus, isLoading, staked, status, token } = useWalletStaked()

  const formatBadge = (amount: string) =>
    Number(amount) > 0 ? formatCompactFiat(Number(amount), 2) : '-'

  if (isLoading) {
    return <StatBadgeSkeleton size="xSmall" />
  }
  return (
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

export const WalletStaked = function () {
  const t = useTranslations('hemi-stake.stats')
  const { isError, isLoading } = useWalletStaked()

  return (
    <StatCard
      badge={<StakedFiatBadge />}
      icon={<WalletIcon height={14} width={17} />}
      isError={isError}
      isLoading={isLoading}
      label={t('your-staked')}
      value={<StakedAmount />}
    />
  )
}
