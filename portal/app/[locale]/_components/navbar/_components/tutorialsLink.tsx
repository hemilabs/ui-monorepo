import { QuestionMark } from 'components/icons/questionMark'
import { useTranslations } from 'use-intl'

import { PageLink } from './pageLink'

type Props = {
  onClick: VoidFunction
}

export const TutorialsLink = function ({ onClick }: Props) {
  const t = useTranslations('navbar')

  return (
    <PageLink
      event="nav - tutorials"
      href="/get-started#tutorials"
      icon={
        <div className="max-md:size-4 md:w-3">
          <QuestionMark className="size-full [&>path]:fill-neutral-400" />
        </div>
      }
      onClick={onClick}
      text={t('tutorials')}
    />
  )
}
