import { useNativeBalance } from '@hemilabs/react-hooks/useNativeBalance'
import { type EvmToken } from 'types/token'
import { useTranslations } from 'use-intl'
import { getNativeToken } from 'utils/nativeToken'

import { resolveInsufficientNativeFeeError } from '../_utils/formState'

export const useInsufficientNativeFeeError = function ({
  chainId,
  nativeFee,
}: {
  chainId: EvmToken['chainId']
  nativeFee: bigint | undefined
}) {
  const t = useTranslations('common')
  const { data: nativeBalance } = useNativeBalance(chainId)
  return resolveInsufficientNativeFeeError({
    message: t('insufficient-balance', {
      symbol: getNativeToken(chainId).symbol,
    }),
    nativeBalance: nativeBalance?.value,
    nativeFee,
  })
}
