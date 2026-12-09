import { Button } from 'components/button'
import { UnstakeStatusEnum, type UnstakeStatusEnumType } from 'types/stake'
import { useTranslations } from 'use-intl'

import { CallToAction } from './callToAction'

type Props = {
  isSubmitting: boolean
  unstakeError: boolean
  unstakeStatus: UnstakeStatusEnumType | undefined
}

export const UnstakeCallToAction = function ({
  isSubmitting,
  unstakeError,
  unstakeStatus,
}: Props) {
  const t = useTranslations()
  if (
    unstakeStatus === undefined ||
    unstakeStatus === UnstakeStatusEnum.UNSTAKE_TX_CONFIRMED
  ) {
    return null
  }

  if (unstakeStatus === UnstakeStatusEnum.UNSTAKE_TX_PENDING) {
    return (
      <CallToAction
        submitButton={
          <Button disabled size="small" type="button">
            {t('stake-page.drawer.unstaking')}
          </Button>
        }
      />
    )
  }

  // only state left is failed, and the user should try again
  return (
    <CallToAction
      submitButton={
        <div className="flex flex-col gap-y-2">
          {unstakeError && (
            <p className="text-sm text-rose-500">
              {t('common.unexpected-error')}
            </p>
          )}
          <Button disabled={isSubmitting} size="small" type="submit">
            {t('common.try-again')}
          </Button>
        </div>
      }
    />
  )
}
