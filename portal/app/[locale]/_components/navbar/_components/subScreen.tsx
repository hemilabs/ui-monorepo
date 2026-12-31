import { type AnalyticsEvent } from 'app/analyticsEvents'
import { ButtonIcon } from 'components/button'
import { useDrawerAnimatedClose } from 'components/drawer'
import { Chevron } from 'components/icons/chevron'
import { CloseIcon } from 'components/icons/closeIcon'
import { useUmami } from 'hooks/useUmami'
import { type ReactNode } from 'react'
import { useTranslations } from 'use-intl'

import { PanelButton } from './account/panelButton'

export const CloseMenuButton = function () {
  const close = useDrawerAnimatedClose()
  const t = useTranslations('common')
  return (
    <div className="ml-auto hidden md:block">
      <ButtonIcon
        aria-label={t('close')}
        onClick={close}
        size="xSmall"
        variant="secondary"
      >
        <CloseIcon />
      </ButtonIcon>
    </div>
  )
}

type HeaderProps = {
  onBack: VoidFunction
  title: string
}

export const SubScreenHeader = function ({ onBack, title }: HeaderProps) {
  const t = useTranslations('navbar')
  return (
    <div className="flex items-center gap-x-2 pb-5">
      <button
        aria-label={t('back')}
        className="flex h-11 items-center rounded-md pl-3 pr-2 hover:bg-neutral-100"
        onClick={onBack}
        type="button"
      >
        <Chevron.Left className="[&>path]:fill-neutral-500" />
      </button>
      <h2 className="text-xl font-semibold text-neutral-950">{title}</h2>
      <CloseMenuButton />
    </div>
  )
}

type ButtonProps = {
  event?: AnalyticsEvent
  icon: ReactNode
  onClick: VoidFunction
  text: string
  value?: string
}

export const SubScreenButton = function ({
  event,
  icon,
  onClick,
  text,
  value,
}: ButtonProps) {
  const { track } = useUmami()

  const onButtonClick = function () {
    if (event) {
      track?.(event)
    }
    onClick()
  }

  return (
    <PanelButton
      icon={icon}
      onClick={onButtonClick}
      rightSection={
        <>
          {value && (
            <span className="capitalize text-neutral-950">{value}</span>
          )}
          <Chevron.Right className="[&>path]:fill-neutral-500" />
        </>
      }
      text={text}
    />
  )
}
