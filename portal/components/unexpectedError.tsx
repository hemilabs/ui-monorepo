import { useTranslations } from 'use-intl'

export const UnexpectedError = function ({ show }: { show: boolean }) {
  const t = useTranslations('common')

  return show ? (
    <p className="text-sm text-rose-500" role="alert">
      {t('unexpected-error')}
    </p>
  ) : null
}
