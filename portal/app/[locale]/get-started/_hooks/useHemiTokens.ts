import { useHemi } from 'hooks/useHemi'
import { useMemo } from 'react'
import { tokenList } from 'tokenList'
import { EvmToken } from 'types/token'
import { isNativeToken } from 'utils/nativeToken'
import { isEvmToken } from 'utils/token'

export const useHemiTokens = function () {
  const hemi = useHemi()

  return useMemo(
    () =>
      tokenList.tokens.filter(
        (token): token is EvmToken =>
          isEvmToken(token) &&
          token.chainId === hemi.id &&
          !isNativeToken(token),
      ),
    [hemi.id],
  )
}
