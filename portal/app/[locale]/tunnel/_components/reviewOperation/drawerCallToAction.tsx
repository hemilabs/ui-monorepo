import { SubmitWhenConnected } from 'components/submitWhenConnected'
import { FormEvent, ReactNode } from 'react'
import { useTranslations } from 'use-intl'

type Props = {
  onSubmit: (e: FormEvent) => void
  submitButton: ReactNode
  unexpectedError?: boolean
}

export function DrawerCallToAction({
  onSubmit,
  submitButton,
  unexpectedError,
}: Props) {
  const t = useTranslations('common')
  return (
    <form
      className="flex w-full flex-col gap-y-2 [&>button]:w-full"
      onSubmit={onSubmit}
    >
      {unexpectedError && (
        <p className="text-sm text-rose-500">{t('unexpected-error')}</p>
      )}
      <SubmitWhenConnected
        submitButton={submitButton}
        submitButtonSize="small"
      />
    </form>
  )
}
