import { CloseIcon } from 'components/icons/closeIcon'
import { WarningIcon } from 'components/icons/warningIcon'
import { ComponentProps, ReactNode } from 'react'
import { useTranslations } from 'use-intl'

type Props = {
  children?: ReactNode
  heading?: string
  icon?: React.ComponentType<ComponentProps<'svg'>>
  onClose?: VoidFunction
  // Use react Node to allow rich translated components
  subheading: ReactNode
}

export const WarningBox = function ({
  children,
  heading,
  icon: Icon = WarningIcon,
  onClose,
  subheading,
}: Props) {
  const t = useTranslations('common')

  const close = !!onClose && (
    <button
      aria-label={t('close-warning')}
      className="size-5 shrink-0 cursor-pointer [&>svg>path]:hover:stroke-neutral-950"
      onClick={onClose}
      type="button"
    >
      <CloseIcon className="size-full" />
    </button>
  )

  return (
    <div className="flex flex-col gap-y-1 rounded-lg bg-neutral-50 p-4 text-sm font-medium">
      {heading ? (
        <>
          <div className="flex items-center gap-x-1">
            <Icon />
            <p className="text-neutral-900">{heading}</p>
            {close}
          </div>
          <p className="text-neutral-500">{subheading}</p>
        </>
      ) : (
        <div className="flex items-start gap-x-1">
          <span className="flex h-4.5 shrink-0 items-center">
            <Icon />
          </span>
          <p className="text-neutral-500">{subheading}</p>
          {close}
        </div>
      )}
      {children}
    </div>
  )
}
