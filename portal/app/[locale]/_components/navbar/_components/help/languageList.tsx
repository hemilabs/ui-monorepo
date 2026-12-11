import { CheckMark } from 'components/icons/checkMark'
import { getLocalizedLocaleName, locales } from 'i18n/routing'
import { useLocale } from 'use-intl'

import { useSelectLocale } from '../../_hooks/useSelectLocale'

export const LanguageList = function () {
  const activeLocale = useLocale()
  const selectLocale = useSelectLocale()

  return (
    <>
      {locales.map(locale => (
        <button
          className="group/row flex w-full items-center justify-between rounded-md px-3 py-2 capitalize hover:bg-neutral-50"
          key={locale}
          onClick={() => selectLocale(locale)}
          type="button"
        >
          <span
            className={`text-base font-medium transition-colors duration-300 group-hover/row:text-neutral-950 md:text-sm ${
              activeLocale === locale ? 'text-neutral-950' : 'text-neutral-700'
            }`}
          >
            {getLocalizedLocaleName(locale)}
          </span>
          <div className={activeLocale === locale ? 'block' : 'invisible'}>
            <CheckMark className="[&>path]:fill-emerald-500" />
          </div>
        </button>
      ))}
    </>
  )
}
