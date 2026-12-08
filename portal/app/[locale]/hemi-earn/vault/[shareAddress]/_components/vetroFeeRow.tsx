import { ExternalLink } from 'components/externalLink'
import { useFormat } from 'hooks/useFormat'
import Skeleton from 'react-loading-skeleton'
import { useTranslations } from 'use-intl'

export type VetroFeeRowProps = {
  feeScheduleUrl?: string
  isError: boolean
  label: string
  percentage: number | undefined
}

export const VetroFeeRow = function ({
  feeScheduleUrl,
  isError,
  label,
  percentage,
}: VetroFeeRowProps) {
  const { formatPercentage } = useFormat()
  const t = useTranslations('hemi-earn')
  const renderValue = function () {
    if (percentage !== undefined) {
      return (
        <span className="text-neutral-950">{formatPercentage(percentage)}</span>
      )
    }
    if (isError) {
      return <span className="text-neutral-950">-</span>
    }
    return <Skeleton className="w-12" />
  }

  return (
    <div className="flex items-center justify-between text-sm font-medium">
      <span className="text-neutral-500">
        {label}
        {feeScheduleUrl ? (
          <>
            {' '}
            <ExternalLink
              className="hoverable-text underline"
              href={feeScheduleUrl}
            >
              {t('view-fees')}
            </ExternalLink>
          </>
        ) : null}
      </span>
      {renderValue()}
    </div>
  )
}
