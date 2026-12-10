import { QueryClientProvider } from '@tanstack/react-query'
import { getStakedBalanceQueryKey } from 'app/[locale]/stake/_hooks/useStakedBalance'
import { useUnstake } from 'app/[locale]/stake/_hooks/useUnstake'
import { UnexpectedError } from 'components/unexpectedError'
import { hemiSepolia } from 'hemi-viem'
import { stakedBalance, unstakeToken } from 'hemi-viem-stake-actions/actions'
import { getTokenBalanceQueryKey } from 'hooks/useBalance'
import en from 'messages/en.json'
import { UnstakeStatusEnum } from 'types/stake'
import { IntlProvider } from 'use-intl'
import { parseEther, zeroAddress } from 'viem'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { createTestQueryClient } from '../createTestQueryClient'

const { captureException, track, waitForTransactionReceipt } = vi.hoisted(
  () => ({
    captureException: vi.fn(),
    track: vi.fn(),
    waitForTransactionReceipt: vi.fn(),
  }),
)

vi.mock('@sentry/react', () => ({ captureException }))
vi.mock('@hemilabs/react-hooks/useEnsureConnectedTo', () => ({
  useEnsureConnectedTo: () => () => Promise.resolve(),
}))
vi.mock('hemi-viem-stake-actions/actions', () => ({
  stakedBalance: vi.fn(),
  unstakeToken: vi.fn(),
}))
vi.mock('hooks/useHemiClient', () => ({
  useHemiClient: () => ({
    chain: { id: 743111 },
    waitForTransactionReceipt,
  }),
  useHemiWalletClient: () => ({ hemiWalletClient: {} }),
}))
vi.mock('hooks/useNetworkType', () => ({
  useNetworkType: () => ['testnet'],
}))
vi.mock('hooks/useUmami', () => ({
  useUmami: () => ({ track }),
}))
vi.mock('wagmi', async importOriginal => ({
  ...(await importOriginal()),
  useAccount: () => ({ address: zeroAddress }),
}))

const token = {
  address: '0x0000000000000000000000000000000000000006',
  chainId: hemiSepolia.id,
  decimals: 18,
  symbol: 'TEST',
}

const UnstakeAction = function () {
  const { isSubmitting, unstake, unstakeError, unstakeStatus } =
    useUnstake(token)
  return (
    <>
      <button
        disabled={isSubmitting}
        onClick={() => unstake({ amountInput: '1' })}
      >
        Unstake
      </button>
      <UnexpectedError show={unstakeError} />
      <output aria-label="Unstake status">{unstakeStatus}</output>
    </>
  )
}

describe('useUnstake', function () {
  it.each([
    { name: 'both balances missing', staked: undefined, wallet: undefined },
    {
      name: 'wallet balance missing',
      staked: parseEther('3'),
      wallet: undefined,
    },
    {
      name: 'staked balance missing',
      staked: undefined,
      wallet: parseEther('2'),
    },
  ])(
    'keeps a successful unstake confirmed with $name',
    async function ({ staked, wallet }) {
      vi.mocked(stakedBalance).mockResolvedValue(parseEther('3'))
      vi.mocked(unstakeToken).mockResolvedValue('0xabcd')
      waitForTransactionReceipt.mockResolvedValueOnce({ status: 'success' })
      const queryClient = createTestQueryClient()
      const balanceQueryKey = getTokenBalanceQueryKey({
        account: zeroAddress,
        chainId: token.chainId,
        tokenAddress: token.address,
      })
      const stakedBalanceQueryKey = getStakedBalanceQueryKey({
        address: zeroAddress,
        networkType: 'testnet',
        token,
      })
      queryClient.setQueryData(balanceQueryKey, wallet)
      queryClient.setQueryData(stakedBalanceQueryKey, staked)
      const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')

      const screen = await render(
        <QueryClientProvider client={queryClient}>
          <IntlProvider locale="en" messages={en}>
            <UnstakeAction />
          </IntlProvider>
        </QueryClientProvider>,
      )

      await screen.getByRole('button', { name: 'Unstake' }).click()

      await expect
        .element(screen.getByLabelText('Unstake status'))
        .toHaveTextContent(String(UnstakeStatusEnum.UNSTAKE_TX_CONFIRMED))
      await expect
        .element(screen.getByRole('button', { name: 'Unstake' }))
        .toBeEnabled()
      await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()
      expect(captureException).not.toHaveBeenCalled()
      expect(track).toHaveBeenCalledWith('stake - unstake success')
      expect(queryClient.getQueryData(balanceQueryKey)).toBe(
        wallet === undefined ? undefined : wallet + parseEther('1'),
      )
      expect(queryClient.getQueryData(stakedBalanceQueryKey)).toBe(
        staked === undefined ? undefined : staked - parseEther('1'),
      )
      expect(invalidateQueries).toHaveBeenCalledWith({
        queryKey: balanceQueryKey,
      })
      expect(invalidateQueries).toHaveBeenCalledWith({
        queryKey: stakedBalanceQueryKey,
      })
    },
  )

  it.each([
    { failsReceiptWait: true, name: 'reports receipt RPC failures' },
    { failsReceiptWait: false, name: 'keeps reverted receipts silent' },
  ])('$name after signing', async function ({ failsReceiptWait }) {
    vi.mocked(stakedBalance).mockResolvedValue(parseEther('1'))
    vi.mocked(unstakeToken).mockResolvedValue('0xabcd')
    const error = new Error('Receipt RPC unavailable')
    if (failsReceiptWait) {
      waitForTransactionReceipt.mockRejectedValueOnce(error)
    } else {
      waitForTransactionReceipt.mockResolvedValueOnce({ status: 'reverted' })
    }

    const screen = await render(
      <QueryClientProvider client={createTestQueryClient()}>
        <IntlProvider locale="en" messages={en}>
          <UnstakeAction />
        </IntlProvider>
      </QueryClientProvider>,
    )

    await screen.getByRole('button', { name: 'Unstake' }).click()

    await expect
      .element(screen.getByLabelText('Unstake status'))
      .toHaveTextContent(String(UnstakeStatusEnum.UNSTAKE_TX_FAILED))
    await expect
      .element(screen.getByRole('button', { name: 'Unstake' }))
      .toBeEnabled()
    expect(waitForTransactionReceipt).toHaveBeenCalledExactlyOnceWith({
      hash: '0xabcd',
    })
    expect(track).toHaveBeenCalledWith('stake - unstake failed')
    if (failsReceiptWait) {
      await expect
        .element(screen.getByRole('alert'))
        .toHaveTextContent(en.common['unexpected-error'])
      expect(captureException).toHaveBeenCalledExactlyOnceWith(error)
    } else {
      await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()
      expect(captureException).not.toHaveBeenCalled()
    }
  })
})
