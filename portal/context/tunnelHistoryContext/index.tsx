import { lazyWithFallback } from 'components/lazyWithFallback'
import {
  createContext,
  Dispatch,
  ReactNode,
  useMemo,
  useReducer,
  useState,
} from 'react'
import {
  type DepositTunnelOperation,
  type WithdrawTunnelOperation,
} from 'types/tunnel'

import { historyReducer, initialState } from './reducer'
import {
  type AddDepositPayload,
  type AddWithdrawalPayload,
  HistoryActions,
  type HistoryReducerState,
  type UpdateDepositPayload,
  type UpdateWithdrawalPayload,
} from './types'

const HistoryLoader = lazyWithFallback(() =>
  import('./historyLoader').then(mod => ({ default: mod.HistoryLoader })),
)

type TunnelHistoryContext = {
  addDepositToTunnelHistory: (payload: AddDepositPayload) => void
  addWithdrawalToTunnelHistory: (payload: AddWithdrawalPayload) => void
  deposits: DepositTunnelOperation[]
  dispatch: Dispatch<HistoryActions>
  history: HistoryReducerState
  resyncHistory: () => void
  syncStatus: HistoryReducerState['status']
  updateDeposit: (payload: UpdateDepositPayload) => void
  updateWithdrawal: (payload: UpdateWithdrawalPayload) => void
  withdrawals: WithdrawTunnelOperation[]
}

export const TunnelHistoryContext = createContext<TunnelHistoryContext>({
  addDepositToTunnelHistory: () => undefined,
  addWithdrawalToTunnelHistory: () => undefined,
  deposits: [],
  dispatch: () => undefined,
  history: { deposits: [], status: 'idle', withdrawals: [] },
  resyncHistory: () => undefined,
  syncStatus: 'idle',
  updateDeposit: () => undefined,
  updateWithdrawal: () => undefined,
  withdrawals: [],
})

type Props = {
  children: ReactNode
}

export const TunnelHistoryProvider = function ({ children }: Props) {
  // use this boolean to force a resync of the history
  const [forceResync, setForceResync] = useState(false)

  const [history, dispatch] = useReducer(historyReducer, initialState)

  const historyContext = useMemo(
    () => ({
      addDepositToTunnelHistory: (payload: AddDepositPayload) =>
        dispatch({ payload, type: 'add-deposit' }),
      addWithdrawalToTunnelHistory: (payload: AddWithdrawalPayload) =>
        dispatch({ payload, type: 'add-withdraw' }),
      deposits: history.deposits.flatMap(d => d.content),
      dispatch,
      history,
      resyncHistory: () => setForceResync(true),
      syncStatus: history.status,
      updateDeposit: (payload: UpdateDepositPayload) =>
        dispatch({ payload, type: 'update-deposit' }),
      updateWithdrawal: (payload: UpdateWithdrawalPayload) =>
        dispatch({ payload, type: 'update-withdraw' }),
      withdrawals: history.withdrawals.flatMap(w => w.content),
    }),
    [dispatch, history],
  )

  return (
    <TunnelHistoryContext.Provider value={historyContext}>
      <HistoryLoader
        dispatch={dispatch}
        forceResync={forceResync}
        history={history}
        setForceResync={setForceResync}
      />
      {children}
    </TunnelHistoryContext.Provider>
  )
}
