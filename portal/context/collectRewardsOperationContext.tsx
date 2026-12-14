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
  const [prevAddress, setPrevAddress] = useState(address)
  const [collectRewardsDashboardOperation, setOperation] =
    useState<CollectAllRewardsDashboardOperation>()

  if (address !== prevAddress) {
    setPrevAddress(address)
    setOperation(undefined)
  }

  const updateCollectRewardsDashboardOperation = useCallback(function (
    payload?: CollectAllRewardsDashboardOperation,
  ) {
    setOperation(previous => ({ ...(previous ?? {}), ...payload }))
  }, [])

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
