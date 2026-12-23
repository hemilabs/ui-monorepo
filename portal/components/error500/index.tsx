import { ExternalLink } from 'components/externalLink'
import { ExclamationMark } from 'components/icons/exclamationMark'
import { Image } from 'components/image'
import hemiSocials from 'hemi-socials'
import { ReactNode } from 'react'
import { useTranslations } from 'use-intl'

import { errorArtwork } from './errorArtwork'

const { discordUrl } = hemiSocials

type Props = {
  description: ReactNode
  reset: VoidFunction
  title: string
  tryAgainLabel: string
}

const Error500 = ({ description, reset, title, tryAgainLabel }: Props) => (
  <div className="flex h-full">
    <Image
      alt=""
      className="absolute inset-0 -top-15 -z-10 m-auto w-4/5"
      {...errorArtwork}
    />
    <div className="m-auto flex flex-col items-center gap-4">
      <ExclamationMark />
      <div className="w-96 text-center max-md:max-w-[80%]">
        <h1 className="text-mid-md font-semibold">{title}</h1>
        <p className="mt-1 font-medium text-neutral-500">{description}</p>
      </div>
      <button
        className="button--base button-primary button-small button-regular"
        onClick={reset}
        type="button"
      >
        {tryAgainLabel}
      </button>
    </div>
  </div>
)

export const LocalizedError500 = function (props: Pick<Props, 'reset'>) {
  const t = useTranslations()

  return (
    <Error500
      {...props}
      description={t.rich('error-pages.unhandled-error.description', {
        link: chunk => (
          <ExternalLink className="hoverable-text" href={discordUrl}>
            {chunk}
          </ExternalLink>
        ),
      })}
      title={t('error-pages.unhandled-error.title')}
      tryAgainLabel={t('common.try-again')}
    />
  )
}

// Rendered outside the IntlProvider, so it can't use use-intl.
const untranslatedTexts = {
  contactUs: 'contact us',
  descriptionEnd: 'if the problem persists.',
  descriptionStart: 'An unexpected error has occurred. Please try again or',
  title: 'Something Went Wrong',
  tryAgain: 'Try again',
}

export const UntranslatedError500 = (props: Pick<Props, 'reset'>) => (
  <Error500
    {...props}
    description={
      <>
        {untranslatedTexts.descriptionStart}
        <ExternalLink className="hoverable-text" href={discordUrl}>
          {' '}
          {untranslatedTexts.contactUs}{' '}
        </ExternalLink>
        {untranslatedTexts.descriptionEnd}
      </>
    }
    title={untranslatedTexts.title}
    tryAgainLabel={untranslatedTexts.tryAgain}
  />
)
