import { LanguageIcon } from 'components/icons/languageIcon'
import { LegalIcon } from 'components/icons/legalIcon'
import { UserIcon } from 'components/icons/userIcon'
import { getLocalizedLocaleName } from 'i18n/routing'
import { useState } from 'react'
import { useLocale, useTranslations } from 'use-intl'

import { LanguageList } from '../help/languageList'
import { LegalText } from '../help/legalText'
import { NavFlyout } from '../navFlyout'

import { AccountGroups } from './accountGroups'
import { PanelSubmenu } from './panelSubmenu'

type Props = {
  close: VoidFunction
}

const AccountPanelContent = function ({ close }: Props) {
  const locale = useLocale()
  const [openSubmenu, setOpenSubmenu] = useState<string>()
  const t = useTranslations('navbar')

  return (
    <AccountGroups
      close={close}
      language={
        <PanelSubmenu
          event="nav - language"
          icon={<LanguageIcon />}
          id="language"
          openSubmenu={openSubmenu}
          setOpenSubmenu={setOpenSubmenu}
          text={t('help.language')}
          value={getLocalizedLocaleName(locale)}
        >
          <LanguageList />
        </PanelSubmenu>
      }
      legal={
        <PanelSubmenu
          event="nav - legal and privacy"
          icon={<LegalIcon />}
          id="legal"
          openSubmenu={openSubmenu}
          setOpenSubmenu={setOpenSubmenu}
          text={t('help.legal-and-privacy')}
        >
          <div className="p-3">
            <LegalText />
          </div>
        </PanelSubmenu>
      }
    />
  )
}

export const AccountPanel = function () {
  const t = useTranslations('navbar')
  return (
    <NavFlyout icon={<UserIcon />} text={t('account')}>
      {close => <AccountPanelContent close={close} />}
    </NavFlyout>
  )
}
