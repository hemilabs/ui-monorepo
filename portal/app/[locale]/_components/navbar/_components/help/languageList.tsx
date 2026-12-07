import { CheckMark } from 'components/icons/checkMark'
import { usePathname, useRouter } from 'i18n/navigation'
import { getLocalizedLocaleName, locales } from 'i18n/routing'
import { useOptimisticSearchParams } from 'nuqs/adapters/react-router/v8'
import { type Locale, useLocale } from 'use-intl'

export const LanguageList = function () {
  const activeLocale = useLocale()
  const pathname = usePathname()
  const searchParams = useOptimisticSearchParams()
  const router = useRouter()

  const onClick = function (locale: Locale) {
    const query = searchParams.toString()
    const fullPath = query ? `${pathname}?${query}` : pathname

    router.push(fullPath, { locale })
  }

  return (
    <>
      {locales.map(locale => (
        <button
          className="group/row flex w-full items-center justify-between rounded-md px-3 py-2 capitalize hover:bg-neutral-50"
          key={locale}
          onClick={() => onClick(locale)}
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
