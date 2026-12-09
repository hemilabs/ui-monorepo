import { QueryClientProvider } from '@tanstack/react-query'
import { useUnstake } from 'app/[locale]/stake/_hooks/useUnstake'
import { UnexpectedError } from 'components/unexpectedError'
import { hemiSepolia } from 'hemi-viem'
import { stakedBalance, unstakeToken } from 'hemi-viem-stake-actions/actions'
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

const UnstakeAction = function () {
  const { isSubmitting, unstake, unstakeError, unstakeStatus } = useUnstake({
    address: '0x0000000000000000000000000000000000000006',
    chainId: hemiSepolia.id,
    decimals: 18,
    symbol: 'TEST',
  })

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
