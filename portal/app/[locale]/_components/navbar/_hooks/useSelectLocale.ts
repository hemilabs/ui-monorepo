import { usePathname, useRouter } from 'i18n/navigation'
import { useOptimisticSearchParams } from 'nuqs/adapters/react-router/v8'
import { type Locale } from 'use-intl'

export const useSelectLocale = function () {
  const pathname = usePathname()
  const searchParams = useOptimisticSearchParams()
  const router = useRouter()

  return function selectLocale(locale: Locale) {
    const query = searchParams.toString()
    const fullPath = query ? `${pathname}?${query}` : pathname

    router.push(fullPath, { locale })
  }
}
