import { useHemi } from 'hooks/useHemi'
import { useHemiToken } from 'hooks/useHemiToken'
import { useToken } from 'hooks/useToken'
import { useMemo } from 'react'
import { type Token } from 'types/token'
import { getVeHemiContractAddress } from 've-hemi-actions'

export const useVeHemiToken = function () {
  const chainId = useHemi().id
  const veHemiAddress = getVeHemiContractAddress(chainId)
  const hemiToken = useHemiToken()
  const query = useToken({
    address: veHemiAddress,
    chainId,
  })

  const data = useMemo(
    () =>
      query.data
        ? ({
            ...query.data,
            logoURI: query.data.logoURI ?? hemiToken.logoURI,
          } satisfies Token)
        : undefined,
    [hemiToken.logoURI, query.data],
  )

  return { ...query, data }
}
