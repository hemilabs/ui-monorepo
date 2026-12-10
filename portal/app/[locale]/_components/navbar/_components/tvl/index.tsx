import { DollarSignIcon } from 'components/icons/dollarSignIcon'
import { useFormat } from 'hooks/useFormat'
import { useNetworkType } from 'hooks/useNetworkType'
import { useTvl } from 'hooks/useTvl'
import { type ReactNode, Suspense } from 'react'
import Skeleton from 'react-loading-skeleton'
import { useTranslations } from 'use-intl'

const Text = ({ children }: { children: ReactNode }) => (
  <h2 className="text-white">{children}</h2>
)

const TvlImpl = function () {
  const { data, isError } = useTvl()
  const { formatCompactFiat } = useFormat()
  const t = useTranslations('navbar')
  const [networkType] = useNetworkType()
  const isNotTestnet = networkType !== 'testnet'

  const renderAmount = function () {
    if (data !== undefined) {
      return <Text>{formatCompactFiat(data)}</Text>
    }

    if (isError) {
      return <Text>{'-'}</Text>
    }

    return (
      <Skeleton
        baseColor="rgba(255,255,255,0.08)"
        highlightColor="rgba(255,255,255,0.4)"
      />
    )
  }

  return (
    isNotTestnet && (
      <section className="relative mb-4 flex h-22 flex-col gap-y-3 rounded-lg bg-neutral-800 p-4 md:mb-0 md:mt-3">
        <div className="flex w-full items-center justify-between">
          <span className="text-sm font-medium text-white">{t('tvl')}:</span>
          <DollarSignIcon className="text-white" />
        </div>
        {renderAmount()}
      </section>
    )
  )
}

export const Tvl = () => (
  <Suspense
    fallback={
      // Statically render a skeleton as TVL is only shown and mainnet, but in addition to this,
      // the position changes on the navbar.
      <Skeleton className="mb-4 h-22 w-full rounded-lg md:mb-0 md:mt-4" />
    }
  >
    <TvlImpl />
  </Suspense>
)
