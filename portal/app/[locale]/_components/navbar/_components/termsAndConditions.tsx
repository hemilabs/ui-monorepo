import { ExternalLink } from 'components/externalLink'
import hemiSocials from 'hemi-socials'
import { useTranslations } from 'use-intl'

const { website } = hemiSocials

export const privacyPolicyUrl = `${website}/privacy-policy/`
export const termsUrl = `${website}/terms`

export const TermsAndConditions = function () {
  const t = useTranslations('navbar')
  return (
    <p className="font-base mx-auto w-full pb-2 text-left text-xs text-neutral-400">
      {t.rich('agree-to-terms-and-policy', {
        policy: chunk => (
          <ExternalLink className="hoverable-text" href={privacyPolicyUrl}>
            {chunk}
          </ExternalLink>
        ),
        terms: chunk => (
          <ExternalLink className="hoverable-text" href={termsUrl}>
            {chunk}
          </ExternalLink>
        ),
      })}
    </p>
  )
}
