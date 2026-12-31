import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ChallengeBtcWithdrawal } from 'app/[locale]/tunnel/_components/challengeBtcWithdrawal'
import en from 'messages/en.json'
import { BtcWithdrawStatus } from 'types/tunnel'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const { address, receipt, track, updateWithdrawal } = vi.hoisted(() => ({
  address: '0x1234567890123456789012345678901234567890',
  receipt: { error: new Error('reverted') },
  track: vi.fn(),
  updateWithdrawal: vi.fn(),
}))

vi.mock('@hemilabs/react-hooks/useNativeBalance', () => ({
  useNativeBalance: () => ({ queryKey: ['native-balance'] }),
}))
vi.mock('app/[locale]/tunnel/_hooks/useBtcTunnel', () => ({
  useChallengeBitcoinWithdrawal: () => ({
    challengeReceiptError: receipt.error,
    challengeWithdrawal: vi.fn(),
  }),
}))
vi.mock('hooks/useTunnelHistory', () => ({
  useTunnelHistory: () => ({ updateWithdrawal }),
}))
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({ track }) }))
vi.mock('wagmi', async importOriginal => ({
  ...(await importOriginal()),
  useAccount: () => ({ address }),
}))

const queryClient = new QueryClient()

const challenge = (status: number) => (
  <QueryClientProvider client={queryClient}>
    <IntlProvider locale="en" messages={en}>
      <ChallengeBtcWithdrawal
        withdrawal={{
          challengeTxHash: `0x${'1'.repeat(64)}`,
          l2ChainId: 743111,
          status,
        }}
      />
    </IntlProvider>
  </QueryClientProvider>
)

const renderChallenge = (status: number) => render(challenge(status))

describe('ChallengeBtcWithdrawal', function () {
  it('marks a reverted challenge as failed', async function () {
    await renderChallenge(BtcWithdrawStatus.CHALLENGE_IN_PROGRESS)

    await expect
      .poll(() => updateWithdrawal)
      .toHaveBeenCalledWith(
        expect.objectContaining({
          address,
          updates: { status: BtcWithdrawStatus.CHALLENGE_FAILED },
        }),
      )
    expect(track).toHaveBeenCalledWith('btc - challenge failed')
  })

  it('tracks a reverted challenge the watcher already marked as failed', async function () {
    await renderChallenge(BtcWithdrawStatus.CHALLENGE_FAILED)

    await expect
      .poll(() => track)
      .toHaveBeenCalledWith('btc - challenge failed')
    expect(updateWithdrawal).not.toHaveBeenCalled()
  })

  it('tracks a failed challenge once when its receipt errors again', async function () {
    const { rerender } = await renderChallenge(
      BtcWithdrawStatus.CHALLENGE_FAILED,
    )
    await expect.poll(() => track).toHaveBeenCalledOnce()

    receipt.error = new Error('reverted again')
    await rerender(challenge(BtcWithdrawStatus.CHALLENGE_FAILED))

    expect(track).toHaveBeenCalledOnce()
  })
})
