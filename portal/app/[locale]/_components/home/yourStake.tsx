import { ClaimRewardsButton } from 'app/[locale]/hemi-stake/_components/stakeTable/claimAllRewards'
import { ClaimableFiat } from 'app/[locale]/hemi-stake/_components/walletClaimable'
import {
  StakedAmount,
  StakedFiatBadge,
} from 'app/[locale]/hemi-stake/_components/walletStaked'
import { useIsCollectingRewards } from 'app/[locale]/hemi-stake/_hooks/useCollectAllRewards'
import { usePositionsWithRewards } from 'app/[locale]/hemi-stake/_hooks/usePositionsWithRewards'
import { useStakingPositions } from 'app/[locale]/hemi-stake/_hooks/useStakingPositions'
import { useWalletClaimable } from 'app/[locale]/hemi-stake/_hooks/useWalletClaimable'
import { useWalletStaked } from 'app/[locale]/hemi-stake/_hooks/useWalletStaked'
import { ButtonLink } from 'components/button'
import { Card } from 'components/card'
import { ErrorBoundary } from 'components/errorBoundary'
import { LazyConnectEvmWallet } from 'components/lazyConnectEvmWallet'
import { PixelPool } from 'components/pixelPool'
import { useNetworkType } from 'hooks/useNetworkType'
import { type ReactNode } from 'react'
import Skeleton from 'react-loading-skeleton'
import { useTranslations } from 'use-intl'
import { walletIsConnected } from 'utils/wallet'
import { useAccount } from 'wagmi'

const renderValue = ({
  isError,
  isLoading,
  skeleton,
  value,
}: {
  isError: boolean
  isLoading: boolean
  skeleton: ReactNode
  value: ReactNode
}) => (!isLoading && !isError ? value : isError ? '-' : skeleton)

const Staked = function () {
  const t = useTranslations('home.your-stake')
  const { isError, isLoading } = useWalletStaked()

  return (
    <div aria-busy={isLoading} className="flex flex-col gap-y-2">
      <span className="body-text-medium text-neutral-600">{t('title')}</span>
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-4xl font-semibold leading-none text-neutral-950">
          {renderValue({
            isError,
            isLoading,
            skeleton: <Skeleton className="h-10 w-40" />,
            value: <StakedAmount />,
          })}
        </p>
        {!isError && <StakedFiatBadge />}
      </div>
    </div>
  )
}

// The card always shows mainnet, so Earn must open on mainnet too
const earnHref = { pathname: '/hemi-stake', query: { networkType: 'mainnet' } }

const Claimable = function () {
  const t = useTranslations('home.your-stake')
  const { data } = useStakingPositions()
  const { isError, isLoading, prices, withBalance } = useWalletClaimable()
  const { positionsWithRewards, tokenIds } = usePositionsWithRewards(data)
  const isCollecting = useIsCollectingRewards()
  const [networkType] = useNetworkType()

  return (
    <div className="flex flex-col gap-y-4">
      <div aria-busy={isLoading} className="flex flex-col gap-y-2">
        <span className="body-text-medium text-neutral-600">
          {t('available-to-claim')}
        </span>
        <p className="text-xl font-semibold leading-none text-neutral-950">
          {renderValue({
            isError,
            isLoading,
            skeleton: <Skeleton className="h-6 w-20" />,
            value: (
              <ErrorBoundary fallback="-">
                <ClaimableFiat prices={prices ?? {}} tokens={withBalance} />
              </ErrorBoundary>
            ),
          })}
        </p>
      </div>
      <div className="flex flex-wrap gap-4">
        {(positionsWithRewards.length > 0 || isCollecting) && (
          <ClaimRewardsButton size="small" tokenIds={tokenIds} />
        )}
        <ButtonLink
          href={networkType === 'testnet' ? earnHref : '/hemi-stake'}
          size="small"
          variant="secondary"
        >
          {t('open-earn')}
        </ButtonLink>
      </div>
    </div>
  )
}

const Disconnected = function () {
  const t = useTranslations()
  return (
    <div className="flex flex-col gap-y-5">
      <div className="flex flex-col gap-y-3">
        <span className="body-text-medium text-neutral-600">
          {t('home.your-stake.title')}
        </span>
        <p className="max-w-96 text-3xl font-semibold text-neutral-950">
          {t('home.your-stake.connect')}
        </p>
      </div>
      <div>
        <LazyConnectEvmWallet
          buttonSize="small"
          text={t('common.connect-wallet')}
        />
      </div>
    </div>
  )
}

export const YourStake = function () {
  const { status } = useAccount()

  return (
    <Card shadow="sm">
      <div className="flex overflow-hidden rounded-xl">
        <div className="flex min-w-0 flex-1 flex-col gap-y-5 p-6">
          {walletIsConnected(status) ? (
            <>
              <Staked />
              <Claimable />
            </>
          ) : (
            <Disconnected />
          )}
        </div>
        <div className="relative w-7 shrink-0 overflow-hidden md:w-2/5">
          <div className="absolute inset-y-0 right-0 w-48 md:w-full">
            <PixelPool quietZone={null} />
          </div>
        </div>
      </div>
    </Card>
  )
}
