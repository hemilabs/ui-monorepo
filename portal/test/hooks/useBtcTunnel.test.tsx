import { QueryClientProvider } from '@tanstack/react-query'
import { ConfirmBtcDeposit } from 'app/[locale]/tunnel/_components/confirmBtcDeposit'
import { RetryBtcDeposit } from 'app/[locale]/tunnel/_components/retryBtcDeposit'
import { RetryBtcWithdraw } from 'app/[locale]/tunnel/_components/retryBtcWithdraw'
import { ReviewBtcDeposit } from 'app/[locale]/tunnel/_components/reviewOperation/reviewBtcDeposit'
import { ReviewBtcWithdrawal } from 'app/[locale]/tunnel/_components/reviewOperation/reviewBtcWithdrawal'
import { ProgressStatus } from 'components/reviewOperation/progressStatus'
import { TunnelHistoryProvider } from 'context/tunnelHistoryContext'
import { getTokenBalanceQueryKey } from 'hooks/useBalance'
import { useTunnelHistory } from 'hooks/useTunnelHistory'
import en from 'messages/en.json'
import { useEffect } from 'react'
import { BtcDepositStatus, BtcWithdrawStatus } from 'types/tunnel'
import { IntlProvider } from 'use-intl'
import { UserRejectedRequestError, zeroAddress } from 'viem'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { createTestQueryClient } from '../createTestQueryClient'

const hemiBtcAddress = '0x0000000000000000000000000000000000000006'

const {
  captureException,
  challengeWithdrawal,
  confirmBtcDeposit,
  initiateBtcDeposit,
  initiateWithdrawal,
  waitForEvmReceipt,
} = vi.hoisted(() => ({
  captureException: vi.fn(),
  challengeWithdrawal: vi.fn(),
  confirmBtcDeposit: vi.fn(),
  initiateBtcDeposit: vi.fn(),
  initiateWithdrawal: vi.fn(),
  waitForEvmReceipt: vi.fn(),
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
  useBitcoin: () => ({ id: 'testnet', name: 'Bitcoin Testnet' }),
}))
vi.mock('hooks/useBitcoinBalance', () => ({
  useBitcoinBalance: () => ({ queryKey: ['btc-balance'] }),
}))
vi.mock('hooks/useBtcDeposits', () => ({
  useBtcDeposits: () => [],
}))
vi.mock('hooks/useHemi', () => ({
  useHemi: () => ({ id: 743111, nativeCurrency: { decimals: 18 } }),
}))
vi.mock('hooks/useChain', () => ({
  useChain: id => ({
    id,
    name: 'Test chain',
    nativeCurrency: { decimals: 18 },
  }),
}))
vi.mock('hooks/useToken', () => ({
  useToken: () => ({ data: { decimals: 8, symbol: 'BTC' } }),
}))
vi.mock('hooks/useEstimateBtcFees', () => ({
  useGetFeePrices: () => ({}),
}))
vi.mock('hooks/useSimpleVaultGracePeriod', () => ({
  useSimpleVaultGracePeriod: () => ({}),
}))
vi.mock('app/[locale]/tunnel/_hooks/useEstimateBtcDepositFees', () => ({
  useEstimateBtcDepositFees: () => ({ fees: BigInt(0) }),
}))
vi.mock('app/[locale]/tunnel/_hooks/useEstimateBtcWithdrawFees', () => ({
  useEstimateBtcWithdrawFees: () => ({ fees: BigInt(0) }),
}))
vi.mock(
  'app/[locale]/tunnel/_hooks/useEstimateBtcChallengeWithdrawFees',
  () => ({
    useEstimateChallengeBtcWithdrawFees: () => ({ fees: BigInt(0) }),
  }),
)
vi.mock('components/addTokenToWallet', () => ({
  AddTokenToWallet: () => null,
}))
vi.mock('components/reviewOperation/chainLabel', () => ({
  ChainLabel: ({ label }) => <span>{label}</span>,
}))
vi.mock('components/reviewOperation/operation', () => ({
  Operation: ({ callToAction, steps }) => (
    <>
      {steps.map((step, index) => (
        <output aria-label={`Step ${index + 1}`} key={index}>
          {step.status}
        </output>
      ))}
      {callToAction}
    </>
  ),
}))
vi.mock('hooks/useHemiClient', () => ({
  useHemiClient: () => ({}),
  useHemiWalletClient: () => ({
    hemiWalletClient: { challengeWithdrawal, initiateWithdrawal },
  }),
}))
vi.mock('context/tunnelHistoryContext/historyLoader', () => ({
  HistoryLoader: () => null,
}))
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({}) }))
vi.mock('hooks/useWaitForTransactionReceipt', () => ({
  useWaitForTransactionReceipt: () => ({ queryKey: ['btc-receipt'] }),
}))
vi.mock('utils/hemi', async importOriginal => ({
  ...(await importOriginal()),
  confirmBtcDeposit,
  getBitcoinDepositFee: () => Promise.resolve(BigInt(0)),
  getBitcoinWithdrawalFee: () => Promise.resolve(BigInt(0)),
  initiateBtcDeposit,
}))
vi.mock('utils/hemiClientExtraActions', async importOriginal => ({
  ...(await importOriginal()),
  getBitcoinWithdrawalVaultIndex: () => Promise.resolve(0),
}))
vi.mock('wagmi', async importOriginal => ({
  ...(await importOriginal()),
  useAccount: () => ({
    address: zeroAddress,
    isConnected: true,
    status: 'connected',
  }),
  useWaitForTransactionReceipt: waitForEvmReceipt,
}))

const renderAction = async function (
  action: 'challenge' | 'confirm' | 'retry' | 'retryWithdraw',
  {
    keepConfirmationMounted,
    receipt,
    receiptError,
  }: {
    keepConfirmationMounted?: boolean
    receipt?: { status: string; transactionHash: string }
    receiptError?: Error
  } = {},
) {
  waitForEvmReceipt.mockImplementation(({ hash }) => ({
    data: hash ? receipt : undefined,
    error: hash ? receiptError : undefined,
    queryKey: ['evm-receipt'],
  }))
  const queryClient = createTestQueryClient()
  const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')
  const advanceStatus = vi.fn()

  const Action = function () {
    const { deposits, dispatch, updateDeposit, updateWithdrawal, withdrawals } =
      useTunnelHistory()
    const deposit = deposits[0]
    const withdrawal = withdrawals[0]

    useEffect(
      function restoreHistory() {
        dispatch({
          payload: {
            deposits: [
              {
                chainId: 'testnet',
                content: [
                  {
                    grossAmount: '10000',
                    l1ChainId: 'testnet',
                    l2ChainId: 743111,
                    l2Token: hemiBtcAddress,
                    status:
                      action === 'retry'
                        ? BtcDepositStatus.BTC_TX_FAILED
                        : BtcDepositStatus.READY_TO_MANUAL_CONFIRM,
                    transactionHash: '0x1234',
                  },
                ],
              },
            ],
            withdrawals: [
              {
                chainId: 'testnet',
                content: [
                  {
                    grossAmount: '10000',
                    l1ChainId: 'testnet',
                    l2ChainId: 743111,
                    l2Token: zeroAddress,
                    status:
                      action === 'retryWithdraw'
                        ? BtcWithdrawStatus.WITHDRAWAL_FAILED
                        : BtcWithdrawStatus.READY_TO_CHALLENGE,
                    to: 'btc-address',
                    transactionHash: '0x5678',
                    uuid: '1',
                  },
                ],
              },
            ],
          },
          type: 'restore',
        })
      },
      [dispatch],
    )

    if (!deposit || !withdrawal) {
      return null
    }

    advanceStatus.mockImplementation(status =>
      action === 'challenge' || action === 'retryWithdraw'
        ? updateWithdrawal(withdrawal, { status })
        : updateDeposit(deposit, { status }),
    )

    return (
      <>
        {action === 'challenge' && (
          <ReviewBtcWithdrawal onClose={vi.fn()} withdrawal={withdrawal} />
        )}
        {action === 'retry' && <RetryBtcDeposit deposit={deposit} />}
        {action === 'retryWithdraw' && (
          <RetryBtcWithdraw withdrawal={withdrawal} />
        )}
        {action === 'confirm' &&
          (keepConfirmationMounted ? (
            <ConfirmBtcDeposit deposit={deposit} />
          ) : (
            <ReviewBtcDeposit deposit={deposit} onClose={vi.fn()} />
          ))}
        <output aria-label="Stored status">
          {action === 'challenge' || action === 'retryWithdraw'
            ? withdrawal.status
            : deposit.status}
        </output>
      </>
    )
  }

  return {
    advanceStatus,
    invalidateQueries,
    queryClient,
    screen: await render(
      <QueryClientProvider client={queryClient}>
        <IntlProvider locale="en" messages={en}>
          <TunnelHistoryProvider>
            <Action />
          </TunnelHistoryProvider>
        </IntlProvider>
      </QueryClientProvider>,
    ),
  }
}

describe('BTC action failures', function () {
  it('preserves a completed deposit when a late hash receipt wait fails', async function () {
    const confirmation = Promise.withResolvers<string>()
    confirmBtcDeposit.mockReturnValueOnce(confirmation.promise)
    const { advanceStatus, queryClient, screen } = await renderAction(
      'confirm',
      {
        keepConfirmationMounted: true,
        receiptError: new Error('Late confirmation reverted'),
      },
    )

    await screen.getByRole('button').click()
    await expect.poll(() => confirmBtcDeposit).toHaveBeenCalledOnce()
    advanceStatus(BtcDepositStatus.BTC_DEPOSITED)
    await expect
      .element(screen.getByLabelText('Stored status'))
      .toHaveTextContent(String(BtcDepositStatus.BTC_DEPOSITED))
    confirmation.resolve('0xabcd')

    await expect
      .poll(() => queryClient.getMutationCache().getAll().at(-1)?.state.status)
      .toBe('success')
    await expect
      .poll(() => waitForEvmReceipt)
      .toHaveBeenCalledWith({ hash: '0xabcd' })
    await expect
      .element(screen.getByLabelText('Stored status'))
      .toHaveTextContent(String(BtcDepositStatus.BTC_DEPOSITED))
  })

  it.each([
    {
      error: new Error('Withdrawal send failed'),
      name: 'plain error',
      shouldReport: true,
    },
    {
      error: new UserRejectedRequestError(new Error('User cancelled')),
      name: 'viem rejection',
      shouldReport: false,
    },
  ])(
    'reports only genuine withdrawal send failures ($name)',
    async function ({ error, shouldReport }) {
      initiateWithdrawal.mockRejectedValueOnce(error)
      const { queryClient, screen } = await renderAction('retryWithdraw')

      await screen.getByRole('button', { name: /try again/i }).click()

      await expect
        .poll(
          () => queryClient.getMutationCache().getAll().at(-1)?.state.status,
        )
        .toBe('error')
      expect(initiateWithdrawal).toHaveBeenCalledOnce()
      if (shouldReport) {
        expect(captureException).toHaveBeenCalledExactlyOnceWith(error)
      } else {
        expect(captureException).not.toHaveBeenCalled()
      }
    },
  )

  it.each(['confirm', 'challenge', 'retry', 'retryWithdraw'] as const)(
    'reports a %s send failure exactly once after the action unmounts',
    async function (action) {
      const pending = Promise.withResolvers()
      const send = {
        challenge: challengeWithdrawal,
        confirm: confirmBtcDeposit,
        retry: initiateBtcDeposit,
        retryWithdraw: initiateWithdrawal,
      }[action]
      send.mockReturnValueOnce(pending.promise)
      const { queryClient, screen } = await renderAction(action)

      await screen.getByRole('button').click()
      await expect.poll(() => send).toHaveBeenCalledOnce()
      await screen.unmount()
      const error = new Error('Wallet send failed')
      pending.reject(error)

      await expect
        .poll(
          () => queryClient.getMutationCache().getAll().at(-1)?.state.status,
        )
        .toBe('error')
      expect(captureException).toHaveBeenCalledExactlyOnceWith(error)
    },
  )

  it.each([
    BtcDepositStatus.BTC_TX_CONFIRMED,
    BtcDepositStatus.BTC_DEPOSITED,
    '0xabcd',
  ])(
    'preserves polling completion and refreshes hemiBTC only for a completed result (%s)',
    async function (confirmationResult) {
      const confirmation = Promise.withResolvers<number | string>()
      confirmBtcDeposit.mockReturnValueOnce(confirmation.promise)
      const { advanceStatus, invalidateQueries, queryClient, screen } =
        await renderAction('confirm')

      await screen.getByRole('button').click()
      await expect.poll(() => confirmBtcDeposit).toHaveBeenCalledOnce()
      advanceStatus(BtcDepositStatus.BTC_DEPOSITED)
      await expect
        .element(screen.getByLabelText('Stored status'))
        .toHaveTextContent(String(BtcDepositStatus.BTC_DEPOSITED))
      confirmation.resolve(confirmationResult)

      await expect
        .poll(
          () => queryClient.getMutationCache().getAll().at(-1)?.state.status,
        )
        .toBe('success')
      await expect
        .element(screen.getByLabelText('Stored status'))
        .toHaveTextContent(String(BtcDepositStatus.BTC_DEPOSITED))
      const balanceInvalidation = {
        queryKey: getTokenBalanceQueryKey({
          account: zeroAddress,
          chainId: 743111,
          tokenAddress: hemiBtcAddress,
        }),
      }
      if (confirmationResult === BtcDepositStatus.BTC_DEPOSITED) {
        expect(invalidateQueries).toHaveBeenCalledWith(balanceInvalidation)
      } else {
        expect(invalidateQueries).not.toHaveBeenCalledWith(balanceInvalidation)
      }
    },
  )

  it.each([
    {
      action: 'confirm',
      error: { code: 4001 },
      name: 'cancelled confirmation',
      status: BtcDepositStatus.BTC_DEPOSITED,
    },
    {
      action: 'confirm',
      error: new Error('Send failed'),
      name: 'failed confirmation',
      status: BtcDepositStatus.BTC_DEPOSITED,
    },
    {
      action: 'challenge',
      error: { code: 4001 },
      name: 'cancelled challenge',
      status: BtcWithdrawStatus.WITHDRAWAL_SUCCEEDED,
    },
    {
      action: 'challenge',
      error: new Error('Send failed'),
      name: 'failed challenge',
      status: BtcWithdrawStatus.WITHDRAWAL_SUCCEEDED,
    },
  ] as const)(
    'preserves a completed operation after a $name',
    async function ({ action, error, status }) {
      const pending = Promise.withResolvers()
      const send =
        action === 'confirm' ? confirmBtcDeposit : challengeWithdrawal
      send.mockReturnValueOnce(pending.promise)
      const { advanceStatus, queryClient, screen } = await renderAction(action)

      await screen.getByRole('button').click()
      await expect.poll(() => send).toHaveBeenCalledOnce()

      advanceStatus(status)
      await expect
        .element(screen.getByLabelText('Stored status'))
        .toHaveTextContent(String(status))
      await expect.element(screen.getByRole('button')).not.toBeInTheDocument()
      pending.reject(error)

      await expect
        .poll(
          () => queryClient.getMutationCache().getAll().at(-1)?.state.status,
        )
        .toBe('error')
      await expect
        .element(screen.getByLabelText('Stored status'))
        .toHaveTextContent(String(status))
      await expect.element(screen.getByRole('button')).not.toBeInTheDocument()
    },
  )

  it.each(['challenge', 'confirm'] as const)(
    'shows and logs %s receipt failures, then clears the message for a rejected retry',
    async function (action) {
      const error = new Error('Receipt RPC unavailable')
      const send =
        action === 'challenge' ? challengeWithdrawal : confirmBtcDeposit
      const retry = Promise.withResolvers()
      send.mockResolvedValueOnce('0xabcd').mockReturnValueOnce(retry.promise)
      const { screen } = await renderAction(action, { receiptError: error })

      await screen.getByRole('button').click()

      await expect
        .element(screen.getByRole('alert'))
        .toHaveTextContent(en.common['unexpected-error'])
      expect(captureException).toHaveBeenCalledExactlyOnceWith(error)
      await expect
        .element(screen.getByLabelText('Step 3'))
        .toHaveTextContent(String(ProgressStatus.FAILED))

      await screen.getByRole('button', { name: /try again/i }).click()

      await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()
      await expect
        .element(screen.getByLabelText('Step 3'))
        .toHaveTextContent(String(ProgressStatus.PROGRESS))
      retry.reject({ code: 4001 })

      await expect
        .element(screen.getByRole('button', { name: /try again/i }))
        .toBeEnabled()
      await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()
      expect(send).toHaveBeenCalledTimes(2)
      expect(captureException).toHaveBeenCalledTimes(1)
    },
  )

  it('reports challenge errors after the status changes, and clears them for a rejected retry', async function () {
    const error = new Error('Insufficient gas')
    const retry = Promise.withResolvers()
    challengeWithdrawal
      .mockRejectedValueOnce(error)
      .mockReturnValueOnce(retry.promise)
    const { screen } = await renderAction('challenge')

    await screen.getByRole('button').click()

    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(en.common['unexpected-error'])
    expect(captureException).toHaveBeenCalledExactlyOnceWith(error)
    await expect
      .element(screen.getByLabelText('Stored status'))
      .toHaveTextContent(String(BtcWithdrawStatus.READY_TO_CHALLENGE))
    await expect
      .element(screen.getByLabelText('Step 3'))
      .toHaveTextContent(String(ProgressStatus.FAILED))

    await screen.getByRole('button', { name: /try again/i }).click()

    await expect
      .element(screen.getByLabelText('Step 3'))
      .toHaveTextContent(String(ProgressStatus.PROGRESS))
    retry.reject({ code: 4001 })

    await expect.poll(() => challengeWithdrawal).toHaveBeenCalledTimes(2)
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()
    await expect
      .element(screen.getByRole('button', { name: /try again/i }))
      .toBeEnabled()
    expect(captureException).toHaveBeenCalledTimes(1)
    await expect
      .element(screen.getByLabelText('Stored status'))
      .toHaveTextContent(String(BtcWithdrawStatus.READY_TO_CHALLENGE))
    await expect
      .element(screen.getByLabelText('Step 3'))
      .toHaveTextContent(String(ProgressStatus.FAILED))
  })

  it.each(['retry', 'retryWithdraw'] as const)(
    'reports failed %s sends and permits a silent rejected retry',
    async function (action) {
      const error = new Error('Wallet send failed')
      const send = action === 'retry' ? initiateBtcDeposit : initiateWithdrawal
      send.mockRejectedValueOnce(error).mockRejectedValueOnce({
        code: 4001,
      })
      const { screen } = await renderAction(action)

      await screen.getByRole('button', { name: /try again/i }).click()

      await expect
        .element(screen.getByRole('alert'))
        .toHaveTextContent(en.common['unexpected-error'])
      expect(captureException).toHaveBeenCalledExactlyOnceWith(error)

      await screen.getByRole('button', { name: /try again/i }).click()

      await expect.poll(() => send).toHaveBeenCalledTimes(2)
      await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()
      await expect
        .element(screen.getByRole('button', { name: /try again/i }))
        .toBeEnabled()
      expect(captureException).toHaveBeenCalledTimes(1)
    },
  )

  it('refreshes the hemiBTC balance when the confirmation precheck finds a completed deposit and unmounts the action', async function () {
    confirmBtcDeposit.mockResolvedValueOnce(BtcDepositStatus.BTC_DEPOSITED)
    const { invalidateQueries, screen } = await renderAction('confirm')

    await screen.getByRole('button').click()

    await expect.element(screen.getByRole('button')).not.toBeInTheDocument()
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: getTokenBalanceQueryKey({
        account: zeroAddress,
        chainId: 743111,
        tokenAddress: hemiBtcAddress,
      }),
    })
    expect(invalidateQueries).not.toHaveBeenCalledWith({
      queryKey: ['btc-balance'],
    })
  })

  it('refreshes the hemiBTC balance after a successful confirmation receipt', async function () {
    confirmBtcDeposit.mockResolvedValueOnce('0xabcd')
    const { invalidateQueries, screen } = await renderAction('confirm', {
      receipt: { status: 'success', transactionHash: '0xabcd' },
    })

    await screen.getByRole('button').click()

    await expect.element(screen.getByRole('button')).not.toBeInTheDocument()
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: getTokenBalanceQueryKey({
        account: zeroAddress,
        chainId: 743111,
        tokenAddress: hemiBtcAddress,
      }),
    })
    expect(invalidateQueries).not.toHaveBeenCalledWith({
      queryKey: ['btc-balance'],
    })
  })

  it('allows confirmation to be retried after both a rejected and a failed send', async function () {
    const error = new Error('Simulation reverted')
    const retry = Promise.withResolvers()
    confirmBtcDeposit
      .mockRejectedValueOnce({ code: 4001 })
      .mockReturnValueOnce(retry.promise)
    const { screen } = await renderAction('confirm')

    await screen.getByRole('button').click()

    await expect
      .element(screen.getByRole('button', { name: /try again/i }))
      .toBeEnabled()
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()
    expect(captureException).not.toHaveBeenCalled()
    await expect
      .element(screen.getByLabelText('Stored status'))
      .toHaveTextContent(String(BtcDepositStatus.READY_TO_MANUAL_CONFIRM))
    await expect
      .element(screen.getByLabelText('Step 3'))
      .toHaveTextContent(String(ProgressStatus.FAILED))

    await screen.getByRole('button', { name: /try again/i }).click()

    await expect
      .element(screen.getByLabelText('Step 3'))
      .toHaveTextContent(String(ProgressStatus.PROGRESS))
    retry.reject(error)

    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(en.common['unexpected-error'])
    expect(confirmBtcDeposit).toHaveBeenCalledTimes(2)
    expect(captureException).toHaveBeenCalledExactlyOnceWith(error)
    await expect
      .element(screen.getByLabelText('Stored status'))
      .toHaveTextContent(String(BtcDepositStatus.READY_TO_MANUAL_CONFIRM))
    await expect
      .element(screen.getByLabelText('Step 3'))
      .toHaveTextContent(String(ProgressStatus.FAILED))
  })
})
