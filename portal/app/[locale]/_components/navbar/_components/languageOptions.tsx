import { getLocalizedLocaleName, locales } from 'i18n/routing'
import { useLocale } from 'use-intl'

import { useSelectLocale } from '../_hooks/useSelectLocale'

import { MenuList, OptionRow } from './menuList'

export const LanguageOptions = function () {
  const activeLocale = useLocale()
  const selectLocale = useSelectLocale()

  return (
    <MenuList>
      {locales.map(locale => (
        <OptionRow
          key={locale}
          label={getLocalizedLocaleName(locale)}
          onClick={() => selectLocale(locale)}
          selected={activeLocale === locale}
        />
      ))}
    </MenuList>
  )
}
