import { QueryClientProvider } from '@tanstack/react-query'
import { BtcWallet } from 'components/connectWallets/wallets/btcWallet'
import en from 'messages/en.json'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { createTestQueryClient } from '../../../createTestQueryClient'

const { captureException, connect, getNetwork } = vi.hoisted(() => ({
  captureException: vi.fn(),
  connect: vi.fn(),
  getNetwork: vi.fn(),
}))

vi.mock('@sentry/react', () => ({ captureException }))
vi.mock('btc-wallet/hooks/useAccount', () => ({
  useAccount: () => ({ status: 'disconnected' }),
}))
vi.mock('hooks/useAllWallets', () => ({
  useAllWallets: () => ({
    btcWallets: [
      {
        connector: { connect, getNetwork, id: 'unisat' },
        id: 'unisat',
        installed: true,
        name: 'UniSat',
      },
    ],
  }),
}))
vi.mock('hooks/useBitcoin', () => ({
  useBitcoin: () => ({ id: 'testnet' }),
}))
vi.mock('hooks/useChainIsSupported', () => ({
  useChainIsSupported: () => false,
}))
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({}) }))

describe('BtcWallet', function () {
  it('propagates BTC connection failures to the accordion and keeps rejected retries silent', async function () {
    const error = new Error('Bitcoin provider unavailable')
    connect.mockRejectedValueOnce(error).mockRejectedValueOnce({ code: 4001 })
    const screen = await render(
      <QueryClientProvider client={createTestQueryClient()}>
        <IntlProvider locale="en" messages={en}>
          <BtcWallet />
        </IntlProvider>
      </QueryClientProvider>,
    )
    const button = screen.getByRole('button', { exact: true, name: 'UniSat' })

    await button.click()

    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(en.common['unexpected-error'])
    expect(captureException).toHaveBeenCalledExactlyOnceWith(error)

    await button.click()

    await expect.poll(() => connect).toHaveBeenCalledTimes(2)
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()
    expect(captureException).toHaveBeenCalledTimes(1)
  })
})
