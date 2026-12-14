import { useTranslations } from 'use-intl'

import { cmcUrl } from './cmcAttribution'
import { LinkRow, MenuList } from './menuList'
import { privacyPolicyUrl, termsUrl } from './termsAndConditions'

export const LegalLinks = function () {
  const t = useTranslations('navbar')
  return (
    <MenuList>
      <LinkRow href={termsUrl}>{t('terms-of-use')}</LinkRow>
      <LinkRow href={privacyPolicyUrl}>{t('privacy-policy')}</LinkRow>
      <LinkRow href={cmcUrl}>
        <span className="text-sm text-neutral-500">
          {t.rich('data-attribution', { link: chunk => chunk })}
        </span>
      </LinkRow>
    </MenuList>
  )
}
