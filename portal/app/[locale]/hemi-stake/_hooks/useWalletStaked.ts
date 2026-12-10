import { useHemiToken } from 'hooks/useHemiToken'
import { useAccount } from 'wagmi'

import { sumActiveStake } from '../_utils/walletStakedTotal'

import { useStakingPositions } from './useStakingPositions'

export const useWalletStaked = function () {
  const token = useHemiToken()
  const { address } = useAccount()
  const { data, fetchStatus, isLoadingError, status } = useStakingPositions()

  return {
    fetchStatus,
    isError: isLoadingError,
    isLoading: status === 'pending',
    staked: sumActiveStake(data ?? [], address),
    status,
    token,
  }
}
