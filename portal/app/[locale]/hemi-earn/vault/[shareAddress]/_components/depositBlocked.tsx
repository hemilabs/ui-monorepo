import { Button } from 'components/button'
import { ExternalLink } from 'components/externalLink'
import { WarningBox } from 'components/warningBox'
import { type ReactNode } from 'react'
import { useTranslations } from 'use-intl'

import { vetroSupportUrl } from '../../../_constants/vetro'
import { useIsSanctioned } from '../../../_hooks/useIsSanctioned'
import {
  type DepositBlockReason,
  depositBlockReasons,
} from '../../../_utils/depositGate'

const supportLink = (chunks: ReactNode) => (
  <ExternalLink
    className="hoverable-text font-medium underline"
    href={vetroSupportUrl}
  >
    {chunks}
  </ExternalLink>
)

const ScreeningUnavailable = function () {
  const t = useTranslations('common')
  const { isFetching, refetch } = useIsSanctioned()

  return (
    <WarningBox subheading={t('unexpected-error')}>
      <div className="mt-2 flex">
        <Button
          disabled={isFetching}
          onClick={() => refetch()}
          size="xSmall"
          type="button"
          variant="secondary"
        >
          {t('try-again')}
        </Button>
      </div>
    </WarningBox>
  )
}

export const DepositBlocked = function ({
  reason,
}: {
  reason: DepositBlockReason
}) {
  const t = useTranslations()
  const blockReason = depositBlockReasons[reason]

  if (blockReason.view === 'support') {
    return (
      <WarningBox
        heading={t(blockReason.headingKey)}
        subheading={t.rich(blockReason.bodyKey, { link: supportLink })}
      />
    )
  }
  if (blockReason.view === 'retry-screening') {
    return <ScreeningUnavailable />
  }
  return <WarningBox subheading={t(blockReason.messageKey)} />
}
