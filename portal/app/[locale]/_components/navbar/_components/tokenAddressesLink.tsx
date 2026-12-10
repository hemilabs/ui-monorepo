import { CopyIcon } from 'components/icons/copyIcon'
import { useTranslations } from 'use-intl'

import { PageLink } from './pageLink'

type Props = {
  onClick: VoidFunction
}

export const TokenAddressesLink = function ({ onClick }: Props) {
  const t = useTranslations('navbar')

  return (
    <PageLink
      event="nav - token addresses"
      href="/get-started#token-addresses"
      icon={
        <div className="max-md:size-4 md:w-3">
          <CopyIcon className="size-full" />
        </div>
      }
      onClick={onClick}
      text={t('token-addresses')}
    />
  )
}
