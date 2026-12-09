import { TransactionHistory } from 'app/[locale]/tunnel/transaction-history/_components/transactionHistory'
import { useTunnelHistory } from 'hooks/useTunnelHistory'
import en from 'messages/en.json'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const { resyncHistory, track } = vi.hoisted(() => ({
  resyncHistory: vi.fn(),
  track: vi.fn(),
}))

vi.mock('hooks/useTunnelHistory', () => ({
  useTunnelHistory: vi.fn(),
}))
vi.mock('hooks/useUmami', () => ({
  useUmami: () => ({ track }),
}))
vi.mock('wagmi', () => ({
  useAccount: () => ({ status: 'connected' }),
}))
vi.mock('app/[locale]/tunnel/_hooks/useTunnelOperation', () => ({
  useTunnelOperation: () => ({ updateTxHash: vi.fn() }),
}))
vi.mock('app/[locale]/tunnel/transaction-history/_components/columns', () => ({
  buildColumns: () => [],
}))
vi.mock('components/table', () => ({
  Table: () => null,
}))

describe('TransactionHistory', function () {
  it.for([
    { hasRows: false, key: 'could-not-load-transactions' },
    { hasRows: true, key: 'could-not-load-all-transactions' },
  ] as const)(
    'retries and tracks refresh from $key',
    async function ({ hasRows, key }) {
      vi.mocked(useTunnelHistory).mockReturnValue({
        deposits: hasRows ? [{ transactionHash: '0x1234' }] : [],
        resyncHistory,
        syncStatus: 'error',
        withdrawals: [],
      })
      const screen = await render(
        <IntlProvider locale="en" messages={en}>
          <TransactionHistory
            filterOption={{
              action: 'all',
              operation: 'all',
              timeDesc: true,
              type: 'all',
            }}
            setFilterOption={vi.fn()}
          />
        </IntlProvider>,
      )

      await expect
        .element(
          screen.getByText(en['tunnel-page']['transaction-history'][key], {
            exact: true,
          }),
        )
        .toBeVisible()
      await screen.getByRole('button', { name: en.common['try-again'] }).click()

      expect(resyncHistory).toHaveBeenCalledOnce()
      expect(track).toHaveBeenCalledExactlyOnceWith('txn refresh')
    },
  )
})
