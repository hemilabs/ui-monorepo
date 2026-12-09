import { QueryClientProvider } from '@tanstack/react-query'
import { ChallengeBtcWithdrawal } from 'app/[locale]/tunnel/_components/challengeBtcWithdrawal'
import { ConfirmBtcDeposit } from 'app/[locale]/tunnel/_components/confirmBtcDeposit'
import { RetryBtcDeposit } from 'app/[locale]/tunnel/_components/retryBtcDeposit'
import en from 'messages/en.json'
import { createContext, useContext, useState } from 'react'
import { BtcDepositStatus, BtcWithdrawStatus } from 'types/tunnel'
import { IntlProvider } from 'use-intl'
import { zeroAddress } from 'viem'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { createTestQueryClient } from '../createTestQueryClient'

const HistoryContext = createContext({})

const {
  captureException,
  challengeWithdrawal,
  confirmBtcDeposit,
  initiateBtcDeposit,
} = vi.hoisted(() => ({
  captureException: vi.fn(),
  challengeWithdrawal: vi.fn(),
  confirmBtcDeposit: vi.fn(),
  initiateBtcDeposit: vi.fn(),
}))

vi.mock('@sentry/react', () => ({ captureException }))
vi.mock('@hemilabs/react-hooks/useEnsureConnectedTo', () => ({
  useEnsureConnectedTo: () => () => Promise.resolve(),
}))
vi.mock('@hemilabs/react-hooks/useNativeBalance', () => ({
  useNativeBalance: () => ({ queryKey: ['native-balance'] }),
}))
vi.mock('app/[locale]/tunnel/_hooks/useTunnelOperation', () => ({
  useTunnelOperation: () => ({ updateTxHash: vi.fn() }),
}))
vi.mock('btc-wallet/hooks/useAccount', () => ({
  useAccount: () => ({ address: 'btc-address', connector: {} }),
}))
vi.mock('hooks/useBitcoin', () => ({
  useBitcoin: () => ({ id: 'testnet' }),
}))
vi.mock('hooks/useBitcoinBalance', () => ({
  useBitcoinBalance: () => ({ queryKey: ['btc-balance'] }),
}))
vi.mock('hooks/useBtcDeposits', () => ({
  useBtcDeposits: () => [],
}))
vi.mock('hooks/useHemi', () => ({
  useHemi: () => ({ id: 743111 }),
}))
vi.mock('hooks/useHemiClient', () => ({
  useHemiClient: () => ({}),
  useHemiWalletClient: () => ({
    hemiWalletClient: { challengeWithdrawal },
  }),
}))
vi.mock('hooks/useTunnelHistory', () => ({
  useTunnelHistory: () => useContext(HistoryContext),
}))
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({}) }))
vi.mock('hooks/useWaitForTransactionReceipt', () => ({
  useWaitForTransactionReceipt: () => ({ queryKey: ['btc-receipt'] }),
}))
vi.mock('utils/hemi', async importOriginal => ({
  ...(await importOriginal()),
  confirmBtcDeposit,
  getBitcoinDepositFee: () => Promise.resolve(BigInt(0)),
  initiateBtcDeposit,
}))
vi.mock('wagmi', async importOriginal => ({
  ...(await importOriginal()),
  useAccount: () => ({ address: zeroAddress, status: 'connected' }),
  useWaitForTransactionReceipt: () => ({ queryKey: ['evm-receipt'] }),
}))

const renderAction = async function (
  action: 'challenge' | 'confirm' | 'retry',
) {
  const queryClient = createTestQueryClient()
  const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

  const Action = function () {
    const [deposit, setDeposit] = useState({
      grossAmount: '10000',
      l1ChainId: 'testnet',
      l2ChainId: 743111,
      status:
        action === 'retry'
          ? BtcDepositStatus.BTC_TX_FAILED
          : BtcDepositStatus.READY_TO_MANUAL_CONFIRM,
    })
    const [withdrawal, setWithdrawal] = useState({
      l2ChainId: 743111,
      l2Token: zeroAddress,
      status: BtcWithdrawStatus.READY_TO_CHALLENGE,
      uuid: '1',
    })

    return (
      <HistoryContext.Provider
        value={{
          updateDeposit(_, updates) {
            setDeposit(old => ({ ...old, ...updates }))
          },
          updateWithdrawal(_, updates) {
            setWithdrawal(old => ({ ...old, ...updates }))
          },
        }}
      >
        {action === 'challenge' && (
          <ChallengeBtcWithdrawal withdrawal={withdrawal} />
        )}
        {action === 'retry' && <RetryBtcDeposit deposit={deposit} />}
        {action === 'confirm' &&
          deposit.status !== BtcDepositStatus.BTC_DEPOSITED && (
            <ConfirmBtcDeposit deposit={deposit} />
          )}
      </HistoryContext.Provider>
    )
  }

  return {
    invalidateQueries,
    screen: await render(
      <QueryClientProvider client={queryClient}>
        <IntlProvider locale="en" messages={en}>
          <Action />
        </IntlProvider>
      </QueryClientProvider>,
    ),
  }
}

describe('BTC action failures', function () {
  it('reports challenge errors after the status changes, and clears them for a rejected retry', async function () {
    const error = new Error('Insufficient gas')
    challengeWithdrawal.mockRejectedValueOnce(error).mockRejectedValueOnce({
      code: 4001,
    })
    const { screen } = await renderAction('challenge')

    await screen.getByRole('button').click()

    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(en.common['unexpected-error'])
    expect(captureException).toHaveBeenCalledExactlyOnceWith(error)

    await screen.getByRole('button', { name: /try again/i }).click()

    await expect.poll(() => challengeWithdrawal).toHaveBeenCalledTimes(2)
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()
    await expect
      .element(screen.getByRole('button', { name: /try again/i }))
      .toBeEnabled()
    expect(captureException).toHaveBeenCalledTimes(1)
  })

  it('reports failed deposit retries and permits a silent rejected retry', async function () {
    const error = new Error('Insufficient UTXOs')
    initiateBtcDeposit.mockRejectedValueOnce(error).mockRejectedValueOnce({
      code: 4001,
    })
    const { screen } = await renderAction('retry')

    await screen.getByRole('button', { name: /try again/i }).click()

    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(en.common['unexpected-error'])
    expect(captureException).toHaveBeenCalledExactlyOnceWith(error)

    await screen.getByRole('button', { name: /try again/i }).click()

    await expect.poll(() => initiateBtcDeposit).toHaveBeenCalledTimes(2)
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()
    await expect
      .element(screen.getByRole('button', { name: /try again/i }))
      .toBeEnabled()
    expect(captureException).toHaveBeenCalledTimes(1)
  })

  it('refreshes the BTC balance when the confirmation precheck finds a completed deposit and unmounts the action', async function () {
    confirmBtcDeposit.mockResolvedValueOnce(BtcDepositStatus.BTC_DEPOSITED)
    const { invalidateQueries, screen } = await renderAction('confirm')

    await screen.getByRole('button').click()

    await expect.element(screen.getByRole('button')).not.toBeInTheDocument()
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['btc-balance'],
    })
  })

  it('allows confirmation to be retried after both a rejected and a failed send', async function () {
    const error = new Error('Simulation reverted')
    confirmBtcDeposit
      .mockRejectedValueOnce({ code: 4001 })
      .mockRejectedValueOnce(error)
    const { screen } = await renderAction('confirm')

    await screen.getByRole('button').click()

    await expect
      .element(screen.getByRole('button', { name: /try again/i }))
      .toBeEnabled()
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()
    expect(captureException).not.toHaveBeenCalled()

    await screen.getByRole('button', { name: /try again/i }).click()

    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(en.common['unexpected-error'])
    expect(confirmBtcDeposit).toHaveBeenCalledTimes(2)
    expect(captureException).toHaveBeenCalledExactlyOnceWith(error)
  })
})
