import { HistoryLoader } from 'context/tunnelHistoryContext/historyLoader'
import {
  historyReducer,
  initialState,
} from 'context/tunnelHistoryContext/reducer'
import {
  getTunnelHistoryDepositStorageKey,
  getTunnelHistoryWithdrawStorageKey,
} from 'context/tunnelHistoryContext/utils'
import { useReducer, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, type RenderResult } from 'vitest-browser-react'

const address = '0x1234567890123456789012345678901234567890'
const chainId = 1
const l2ChainId = 43111
const depositKey = getTunnelHistoryDepositStorageKey(
  chainId,
  l2ChainId,
  address,
)
const withdrawalKey = getTunnelHistoryWithdrawStorageKey(
  chainId,
  l2ChainId,
  address,
)

const otherAddress = '0x0987654321098765432109876543210987654321'
const otherDepositKey = getTunnelHistoryDepositStorageKey(
  chainId,
  l2ChainId,
  otherAddress,
)
const otherWithdrawalKey = getTunnelHistoryWithdrawStorageKey(
  chainId,
  l2ChainId,
  otherAddress,
)

const { account, remoteNetworks } = vi.hoisted(() => ({
  account: { address: '0x1234567890123456789012345678901234567890' },
  remoteNetworks: [{ id: 1 }],
}))

vi.mock('hooks/useHemi', () => ({
  useHemi: () => ({ id: 43111 }),
}))
vi.mock('hooks/useNetworks', () => ({
  useNetworks: () => ({ remoteNetworks }),
}))
vi.mock('hooks/useNetworkType', () => ({
  useNetworkType: () => ['mainnet'],
}))
vi.mock('hooks/usePollHistory', () => ({
  usePollHistory: vi.fn(),
}))
vi.mock('wagmi', () => ({
  useAccount: () => account,
}))

afterEach(function () {
  account.address = address
  ;[depositKey, withdrawalKey, otherDepositKey, otherWithdrawalKey].forEach(
    key => localStorage.removeItem(key),
  )
})

const readDeposits = (key: string) =>
  JSON.parse(localStorage.getItem(key) ?? 'null')?.content

const History = function () {
  const [history, dispatch] = useReducer(historyReducer, initialState)
  const [forceResync, setForceResync] = useState(false)
  return (
    <>
      <button
        onClick={() =>
          dispatch({
            payload: {
              address,
              deposit: { l1ChainId: chainId, transactionHash: '0xnew' },
            },
            type: 'add-deposit',
          })
        }
      >
        Add
      </button>
      <button onClick={() => dispatch({ payload: { chainId }, type: 'sync' })}>
        Sync
      </button>
      <button onClick={() => setForceResync(true)}>Resync</button>
      <HistoryLoader
        dispatch={dispatch}
        forceResync={forceResync}
        history={history}
        setForceResync={setForceResync}
      />
    </>
  )
}

const renderSyncedHistory = async function () {
  localStorage.setItem(
    depositKey,
    JSON.stringify({
      chunkIndex: 0,
      content: [{ l1ChainId: chainId, transactionHash: '0xdeposit' }],
      fromBlock: 123,
    }),
  )
  const screen = await render(<History />)
  await screen.getByRole('button', { exact: true, name: 'Sync' }).click()
  await expect
    .poll(() => JSON.parse(localStorage.getItem(depositKey) ?? 'null')?.status)
    .toBe('syncing')
  return screen
}

const expectNewDepositUnsaved = () =>
  expect(readDeposits(depositKey)).not.toContainEqual(
    expect.objectContaining({ transactionHash: '0xnew' }),
  )

const switchAccount = async function (screen: RenderResult) {
  account.address = otherAddress
  await screen.rerender(<History />)
  await screen.getByRole('button', { exact: true, name: 'Sync' }).click()
}

describe('HistoryLoader', function () {
  it('persists history and subsequent operation updates while sync is in error', async function () {
    const deposit = { transactionHash: '0xdeposit' }
    const withdrawal = { transactionHash: '0xwithdrawal' }
    const history = {
      deposits: [
        {
          chainId,
          chunkIndex: 2,
          content: [deposit],
          fromBlock: 123,
          status: 'error',
        },
      ],
      status: 'error',
      withdrawals: [
        {
          chainId,
          chunkIndex: 3,
          content: [withdrawal],
          fromBlock: 456,
          status: 'error',
        },
      ],
    }
    const props = {
      dispatch: vi.fn(),
      forceResync: false,
      history,
      setForceResync: vi.fn(),
    }
    const screen = await render(<HistoryLoader {...props} />)

    await expect
      .poll(() => JSON.parse(localStorage.getItem(depositKey) ?? 'null'))
      .toEqual(history.deposits[0])
    await expect
      .poll(() => JSON.parse(localStorage.getItem(withdrawalKey) ?? 'null'))
      .toEqual(history.withdrawals[0])

    const updatedHistory = {
      ...history,
      deposits: [
        {
          ...history.deposits[0],
          content: [
            { ...deposit, timestamp: 100 },
            { transactionHash: '0xnew' },
          ],
        },
      ],
      withdrawals: [
        {
          ...history.withdrawals[0],
          content: [{ ...withdrawal, timestamp: 200 }],
        },
      ],
    }
    await screen.rerender(<HistoryLoader {...props} history={updatedHistory} />)

    await expect
      .poll(() => JSON.parse(localStorage.getItem(depositKey) ?? 'null'))
      .toEqual(updatedHistory.deposits[0])
    await expect
      .poll(() => JSON.parse(localStorage.getItem(withdrawalKey) ?? 'null'))
      .toEqual(updatedHistory.withdrawals[0])
  })

  it('does not save the previous account history under the new account', async function () {
    const screen = await renderSyncedHistory()

    await switchAccount(screen)

    await expect.poll(() => readDeposits(otherDepositKey)).toEqual([])
    expect(readDeposits(depositKey)).toEqual([
      expect.objectContaining({ transactionHash: '0xdeposit' }),
    ])
  })

  it('saves the pending update of the previous account when switching', async function () {
    const screen = await renderSyncedHistory()

    await screen.getByRole('button', { name: 'Add' }).click()
    expectNewDepositUnsaved()
    await switchAccount(screen)

    await expect.poll(() => readDeposits(otherDepositKey)).toEqual([])
    expect(readDeposits(depositKey)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ transactionHash: '0xnew' }),
      ]),
    )
  })

  it('does not write a pending save back after a resync clears the history', async function () {
    const screen = await renderSyncedHistory()

    await screen.getByRole('button', { name: 'Add' }).click()
    expectNewDepositUnsaved()
    await screen.getByRole('button', { name: 'Resync' }).click()

    await new Promise(resolve => setTimeout(resolve, 700))
    expect(localStorage.getItem(depositKey)).toBeNull()
  })
})
