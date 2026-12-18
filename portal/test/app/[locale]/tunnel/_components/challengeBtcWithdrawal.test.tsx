import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ChallengeBtcWithdrawal } from 'app/[locale]/tunnel/_components/challengeBtcWithdrawal'
import en from 'messages/en.json'
import { BtcWithdrawStatus } from 'types/tunnel'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const { track, updateWithdrawal } = vi.hoisted(() => ({
  track: vi.fn(),
  updateWithdrawal: vi.fn(),
}))

vi.mock('@hemilabs/react-hooks/useNativeBalance', () => ({
  useNativeBalance: () => ({ queryKey: ['native-balance'] }),
}))
vi.mock('hooks/useBtcTunnel', () => ({
  useChallengeBitcoinWithdrawal: () => ({
    challengeReceiptError: new Error('reverted'),
    challengeWithdrawal: vi.fn(),
  }),
}))
vi.mock('hooks/useTunnelHistory', () => ({
  useTunnelHistory: () => ({ updateWithdrawal }),
}))
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({ track }) }))
vi.mock('wagmi', async importOriginal => ({
  ...(await importOriginal()),
  useAccount: () => ({}),
}))

const renderChallenge = (status: number) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <IntlProvider locale="en" messages={en}>
        <ChallengeBtcWithdrawal withdrawal={{ l2ChainId: 743111, status }} />
      </IntlProvider>
    </QueryClientProvider>,
  )

describe('ChallengeBtcWithdrawal', function () {
  it('marks a reverted challenge as failed', async function () {
    await renderChallenge(BtcWithdrawStatus.CHALLENGE_IN_PROGRESS)

    await expect
      .poll(() => updateWithdrawal)
      .toHaveBeenCalledWith(expect.anything(), {
        status: BtcWithdrawStatus.CHALLENGE_FAILED,
      })
    expect(track).toHaveBeenCalledWith('btc - challenge failed')
  })

  it('tracks a reverted challenge the watcher already marked as failed', async function () {
    await renderChallenge(BtcWithdrawStatus.CHALLENGE_FAILED)

    await expect
      .poll(() => track)
      .toHaveBeenCalledWith('btc - challenge failed')
    expect(updateWithdrawal).not.toHaveBeenCalled()
  })
})
