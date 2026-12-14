import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react'
import { type CollectAllRewardsDashboardOperation } from 'types/stakingDashboard'
import { useAccount } from 'wagmi'

type CollectRewardsOperationContextValue = {
  collectRewardsDashboardOperation?: CollectAllRewardsDashboardOperation
  updateCollectRewardsDashboardOperation: (
    payload?: CollectAllRewardsDashboardOperation,
  ) => void
}

const CollectRewardsOperationContext = createContext<
  CollectRewardsOperationContextValue | undefined
>(undefined)

export const CollectRewardsOperationProvider = function ({
  children,
}: {
  children: ReactNode
}) {
  const { address } = useAccount()
  const [claim, setClaim] = useState<{
    address: typeof address
    operation?: CollectAllRewardsDashboardOperation
  }>({ address })

  if (claim.address !== address) {
    setClaim({ address })
  }

  const updateCollectRewardsDashboardOperation = useCallback(
    function (payload?: CollectAllRewardsDashboardOperation) {
      setClaim(previous =>
        previous.address === address
          ? {
              address,
              operation: { ...(previous.operation ?? {}), ...payload },
            }
          : previous,
      )
    },
    [address],
  )

  const collectRewardsDashboardOperation = claim.operation

  const value = useMemo(
    () => ({
      collectRewardsDashboardOperation,
      updateCollectRewardsDashboardOperation,
    }),
    [collectRewardsDashboardOperation, updateCollectRewardsDashboardOperation],
  )

  return (
    <CollectRewardsOperationContext.Provider value={value}>
      {children}
    </CollectRewardsOperationContext.Provider>
  )
}

export const useCollectRewardsOperation = function () {
  const context = useContext(CollectRewardsOperationContext)
  if (!context) {
    throw new Error(
      'useCollectRewardsOperation must be used inside <CollectRewardsOperationProvider>',
    )
  }
  return context
}
