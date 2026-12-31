import { useTokenPrices } from 'hooks/useTokenPrices'
import { useMemo } from 'react'
import { type EvmToken } from 'types/token'
import { isDataUnavailable } from 'utils/queryStatus'

import { findRewardToken } from '../_utils/rewardToken'

import { useClaimablePositions } from './useClaimablePositions'
import { useRewardTokens } from './useRewardTokens'
import { useStakingPositions } from './useStakingPositions'

export const useWalletClaimable = function () {
  const positionsQuery = useStakingPositions()
  const pricesQuery = useTokenPrices()
  const { hasError, isPending: areTokensPending, tokens } = useRewardTokens()

  const tokenIds = useMemo(
    () => positionsQuery.data?.map(({ tokenId }) => tokenId) ?? [],
    [positionsQuery.data],
  )
  const rewardsQuery = useClaimablePositions(tokenIds)

  const claimable = rewardsQuery.rewards
    .filter(({ amount }) => amount > BigInt(0))
    .map(reward => ({ reward, token: findRewardToken(tokens, reward.token) }))
    .filter(
      (entry): entry is typeof entry & { token: EvmToken } =>
        entry.token !== undefined,
    )

  const withBalance = claimable.map(({ reward, token }) => ({
    ...token,
    address: reward.token,
    balance: reward.amount,
  }))

  const needsPrices = withBalance.length > 0

  const pricesUnavailable = isDataUnavailable({
    fetchStatus: pricesQuery.fetchStatus,
    status: pricesQuery.status,
  })

  const isError = [
    positionsQuery.isLoadingError,
    needsPrices && pricesUnavailable,
    rewardsQuery.isLoadingError,
    hasError,
  ].some(Boolean)

  const isLoading = [
    positionsQuery.status === 'pending' && !positionsQuery.isError,
    needsPrices && pricesQuery.isPending && !pricesUnavailable,
    rewardsQuery.isPending,
    areTokensPending,
  ].some(Boolean)

  return {
    claimable,
    isError,
    isLoading,
    prices: pricesQuery.data,
    withBalance,
  }
}
