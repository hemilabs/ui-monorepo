import { HistoryLoader } from 'context/tunnelHistoryContext/historyLoader'
import {
  getTunnelHistoryDepositStorageKey,
  getTunnelHistoryWithdrawStorageKey,
} from 'context/tunnelHistoryContext/utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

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

const { remoteNetworks } = vi.hoisted(() => ({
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
  useAccount: () => ({ address: '0x1234567890123456789012345678901234567890' }),
}))

afterEach(function () {
  localStorage.removeItem(depositKey)
  localStorage.removeItem(withdrawalKey)
})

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
})
