import { OrangeCheckIcon } from 'components/icons/orangeCheckIcon'
import { Image } from 'components/image'
import { ReactNode } from 'react'
import { useTranslations } from 'use-intl'

import { ClockIcon } from './_icons/clockIcon'
import { gradientLoading } from './_images/gradientLoading'
import { ProgressStatus, type ProgressStatusType } from './progressStatus'

type Props = {
  description: ReactNode
  status: ProgressStatusType
}

export function SubStep({ description, status }: Props) {
  const isProgress = status === ProgressStatus.PROGRESS
  const isCompleted = status === ProgressStatus.COMPLETED
  const t = useTranslations('common')

  return (
    <div className="flex items-start gap-x-3">
      {isCompleted ? (
        <div className="shrink-0">
          <OrangeCheckIcon />
        </div>
      ) : (
        <div
          className={`relative flex size-5 shrink-0 items-center justify-center rounded-full ${
            isProgress
              ? 'bg-orange-100 text-orange-600'
              : 'bg-neutral-300/50 text-neutral-500'
          }`}
        >
          {isProgress && (
            <Image
              alt={t('loading')}
              className="absolute inset-0 size-full animate-spin object-contain"
              loading="eager"
              src={gradientLoading.src}
            />
          )}
          <ClockIcon />
        </div>
      )}

      <span className={isProgress ? 'text-orange-600' : 'text-neutral-500'}>
        {description}
      </span>
    </div>
  )
}
