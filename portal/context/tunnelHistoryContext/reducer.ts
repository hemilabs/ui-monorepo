import {
  type DepositTunnelOperation,
  type WithdrawTunnelOperation,
} from 'types/tunnel'

import { type HistoryActions, type HistoryReducerState } from './types'
import {
  addOperation,
  getSyncStatus,
  syncContent,
  updateChainSyncStatus,
  updateOperation,
} from './utils'

// the _:never is used to fail compilation if a case is missing
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const compilationError: (_: never) => never = function (_) {
  throw new Error('Missing implementation of action in reducer')
}

export const initialState: HistoryReducerState = {
  deposits: [],
  status: 'idle',
  withdrawals: [],
}

const isFromAnotherAccount = (
  state: HistoryReducerState,
  action: HistoryActions,
) =>
  (action.type === 'add-deposit' ||
    action.type === 'add-withdraw' ||
    action.type === 'update-deposit' ||
    action.type === 'update-withdraw') &&
  action.payload.address !== state.address

export const historyReducer = function (
  state: HistoryReducerState,
  action: HistoryActions,
) {
  if (isFromAnotherAccount(state, action)) {
    return state
  }

  // Disabling "complexity" rule as this comes from being many actions for the reducer.
  // I don't think using an object mapping (which would pass the rule) would make this more readable.
  // eslint-disable-next-line complexity
  const getNewState = function () {
    const { type } = action
    switch (type) {
      case 'add-deposit': {
        const { deposit } = action.payload
        const deposits = addOperation(state.deposits, deposit)

        return {
          ...state,
          deposits,
        } satisfies Omit<HistoryReducerState, 'status'>
      }
      case 'add-withdraw': {
        const { withdrawal } = action.payload
        const withdrawals = addOperation(state.withdrawals, withdrawal)
        return {
          ...state,
          withdrawals,
        } satisfies Omit<HistoryReducerState, 'status'>
      }
      case 'reset':
        return { ...initialState } satisfies Omit<HistoryReducerState, 'status'>
      case 'restore': {
        const { payload } = action
        return {
          ...state,
          address: payload.address,
          deposits: payload.deposits.map(chainDeposits => ({
            ...chainDeposits,
            content: chainDeposits.content.map(
              deposit =>
                ({
                  ...deposit,
                  l1ChainId: deposit.l1ChainId,
                  l2ChainId: deposit.l2ChainId,
                }) as DepositTunnelOperation,
            ),
            status: 'ready',
          })),
          withdrawals: payload.withdrawals.map(chainWithdrawals => ({
            ...chainWithdrawals,
            content: chainWithdrawals.content.map(
              withdrawal =>
                ({
                  ...withdrawal,
                  l1ChainId: withdrawal.l1ChainId,
                  l2ChainId: withdrawal.l2ChainId,
                }) as WithdrawTunnelOperation,
            ),
            status: 'ready',
          })),
        } satisfies Omit<HistoryReducerState, 'status'>
      }
      case 'sync': {
        const { chainId } = action.payload
        return updateChainSyncStatus(state, chainId, 'syncing')
      }
      case 'sync-deposits': {
        const { chainId } = action.payload
        const deposits = state.deposits.map(currentDeposits =>
          currentDeposits.chainId === chainId
            ? syncContent(currentDeposits, action.payload)
            : currentDeposits,
        )

        return {
          ...state,
          deposits,
        } satisfies Omit<HistoryReducerState, 'status'>
      }
      case 'sync-finished': {
        const { chainId } = action.payload
        return updateChainSyncStatus(state, chainId, 'finished')
      }
      case 'sync-error': {
        const { chainId } = action.payload
        return updateChainSyncStatus(state, chainId, 'error')
      }
      case 'sync-withdrawals': {
        const { chainId } = action.payload
        const withdrawals = state.withdrawals.map(chainWithdrawals =>
          chainWithdrawals.chainId === chainId
            ? syncContent(chainWithdrawals, action.payload)
            : chainWithdrawals,
        )
        return {
          ...state,
          withdrawals,
        } satisfies Omit<HistoryReducerState, 'status'>
      }
      case 'update-deposit': {
        const { deposit, updates } = action.payload
        const deposits = updateOperation(state.deposits, {
          operation: deposit,
          updates,
        })

        return {
          ...state,
          deposits,
        } satisfies Omit<HistoryReducerState, 'status'>
      }
      case 'update-withdraw': {
        const { updates, withdrawal } = action.payload
        const withdrawals = updateOperation(state.withdrawals, {
          operation: withdrawal,
          updates,
        })

        return {
          ...state,
          withdrawals,
        } satisfies Omit<HistoryReducerState, 'status'>
      }
      default:
        // if a switch statement is missing on all possible actions
        // this will fail on compile time
        return compilationError(type)
    }
  }

  const newState = getNewState()
  return {
    ...newState,
    status: getSyncStatus(newState),
  } satisfies HistoryReducerState
}
