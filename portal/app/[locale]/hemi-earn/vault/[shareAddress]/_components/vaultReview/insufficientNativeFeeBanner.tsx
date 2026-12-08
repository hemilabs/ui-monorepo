import { WarningBox } from 'components/warningBox'
import { type EvmToken } from 'types/token'
import { useTranslations } from 'use-intl'
import { getNativeToken } from 'utils/nativeToken'

import { useInsufficientNativeFeeError } from '../../_hooks/useInsufficientNativeFeeError'
import { isInsufficientNativeFee } from '../../_utils/failureReason'

type Props = {
  chainId: EvmToken['chainId']
  failureReason: string | undefined
  nativeFee: bigint | undefined
}

export const InsufficientNativeFeeBanner = function ({
  chainId,
  failureReason,
  nativeFee,
}: Props) {
  const t = useTranslations('hemi-earn.vault.drawer')
  const nativeFeeError = useInsufficientNativeFeeError({ chainId, nativeFee })

  if (!isInsufficientNativeFee(failureReason) || !nativeFeeError) {
    return null
  }

  return (
    <div className="px-4 py-6 md:px-6">
      <WarningBox
        subheading={t('insufficient-native-fee', {
          symbol: getNativeToken(chainId).symbol,
        })}
      />
    </div>
  )
}
