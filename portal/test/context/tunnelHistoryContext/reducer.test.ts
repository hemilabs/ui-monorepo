import {
  historyReducer,
  initialState,
} from 'context/tunnelHistoryContext/reducer'
import {
  type HistoryActions,
  type HistoryReducerState,
  type StorageChain,
} from 'context/tunnelHistoryContext/types'
import {
  type DepositTunnelOperation,
  type WithdrawTunnelOperation,
} from 'types/tunnel'
import { type Address } from 'viem'
import { describe, expect, it } from 'vitest'

describe('context/tunnelHistoryContext/reducer', function () {
  it('marks only the failed chain as error', function () {
    const chain = {
      chainId: 11155111,
      chunkIndex: 0,
      content: [],
      fromBlock: 0,
      status: 'finished',
    } as StorageChain
    const otherChain = { ...chain, chainId: 1 }
    const state = {
      ...initialState,
      deposits: [chain, otherChain],
      withdrawals: [chain, otherChain],
    }

    const result = historyReducer(state, {
      payload: { chainId: chain.chainId },
      type: 'sync-error',
    })

    expect(result.deposits[0].status).toBe('error')
    expect(result.withdrawals[0].status).toBe('error')
    expect(result.deposits[1]).toEqual(otherChain)
    expect(result.withdrawals[1]).toEqual(otherChain)
    expect(result.status).toBe('error')
  })

  it('keeps the address the history was restored for until a reset', function () {
    const address = '0x1234567890123456789012345678901234567890'

    const restored = historyReducer(initialState, {
      payload: { address, deposits: [], withdrawals: [] },
      type: 'restore',
    })
    const synced = historyReducer(restored, {
      payload: { chainId: 1 },
      type: 'sync',
    })

    expect(synced.address).toBe(address)
    expect(historyReducer(synced, { type: 'reset' }).address).toBeUndefined()
  })

  describe('writes from the account that started the operation', function () {
    const address = '0x1234567890123456789012345678901234567890'
    const otherAddress = '0x0987654321098765432109876543210987654321'
    const deposit = {
      l1ChainId: 1,
      transactionHash: '0xdeposit',
    } as DepositTunnelOperation
    const withdrawal = {
      l1ChainId: 1,
      transactionHash: '0xwithdrawal',
    } as WithdrawTunnelOperation
    const chain = { chainId: 1, chunkIndex: 0, fromBlock: 0, status: 'ready' }
    const state = {
      ...initialState,
      address,
      deposits: [{ ...chain, content: [deposit] }],
      withdrawals: [{ ...chain, content: [withdrawal] }],
    } as HistoryReducerState
    const updates = { timestamp: 100 }

    const newDeposit = { ...deposit, transactionHash: '0xnew' } as const
    const newWithdrawal = { ...withdrawal, transactionHash: '0xnew' } as const

    const writes = [
      {
        action: { payload: { deposit: newDeposit }, type: 'add-deposit' },
        operation: newDeposit,
      },
      {
        action: {
          payload: { withdrawal: newWithdrawal },
          type: 'add-withdraw',
        },
        operation: newWithdrawal,
      },
      {
        action: { payload: { deposit, updates }, type: 'update-deposit' },
        operation: { ...deposit, ...updates },
      },
      {
        action: { payload: { updates, withdrawal }, type: 'update-withdraw' },
        operation: { ...withdrawal, ...updates },
      },
    ]

    const write = (
      { payload, type }: (typeof writes)[number]['action'],
      from: Address,
    ) =>
      historyReducer(state, {
        payload: { ...payload, address: from },
        type,
      } as HistoryActions)

    it.each(writes)(
      'applies $action.type to the history of that account',
      function ({ action, operation }) {
        const { deposits, withdrawals } = write(action, address)

        expect(
          [...deposits, ...withdrawals].flatMap(({ content }) => content),
        ).toContainEqual(operation)
      },
    )

    it.each(writes)(
      'ignores $action.type if another account is loaded',
      function ({ action }) {
        expect(write(action, otherAddress)).toBe(state)
      },
    )
  })
})
