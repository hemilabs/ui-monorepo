import { ButtonLink } from 'components/button'
import { Chevron } from 'components/icons/chevron'
import { useTranslations } from 'use-intl'

import { useMainnetHref } from '../../_hooks/useMainnetHref'

export const FullAnalyticsLink = function () {
  const href = useMainnetHref('/hemi-stake/analytics')
  const t = useTranslations('home.sections')
  return (
    <div className="group -mx-2.5">
      <ButtonLink href={href} size="xSmall" variant="tertiary">
        {t('full-analytics')}
        <Chevron.Right className="[&>path]:fill-neutral-500 group-hover:[&>path]:fill-neutral-950" />
      </ButtonLink>
    </div>
  )
}
