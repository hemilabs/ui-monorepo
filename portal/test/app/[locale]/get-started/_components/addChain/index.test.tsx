import { QueryClientProvider } from '@tanstack/react-query'
import { AddChain } from 'app/[locale]/get-started/_components/addChain'
import en from 'messages/en.json'
import { hemiTestnet } from 'networks/hemiTestnet'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { createTestQueryClient } from '../../../../../createTestQueryClient'

const { addChain, captureException } = vi.hoisted(() => ({
  addChain: vi.fn(),
  captureException: vi.fn(),
}))

vi.mock('@sentry/react', () => ({ captureException }))
vi.mock('hooks/useDrawerContext', () => ({ useDrawerContext: () => ({}) }))
vi.mock('hooks/useIsConnectedToExpectedNetwork', () => ({
  useIsConnectedToExpectedNetwork: () => false,
}))
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({}) }))
vi.mock('app/[locale]/get-started/_hooks/useChainAdded', () => ({
  useChainAdded: () => [false, vi.fn()],
}))
vi.mock('wagmi', () => ({
  useAccount: () => ({ isConnected: true }),
  useWalletClient: () => ({ data: { addChain } }),
}))

describe('AddChain', function () {
  it('reports add-chain failures and clears the error for a silent rejected retry', async function () {
    const error = new Error('Provider disconnected')
    addChain.mockRejectedValueOnce(error).mockRejectedValueOnce({ code: 4001 })
    const screen = await render(
      <QueryClientProvider client={createTestQueryClient()}>
        <IntlProvider locale="en" messages={en}>
          <AddChain chain={hemiTestnet}>
            <button type="button">Add network</button>
          </AddChain>
        </IntlProvider>
      </QueryClientProvider>,
    )
    const button = screen.getByRole('button', { name: 'Add network' })

    await button.click()

    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(en.common['unexpected-error'])
    expect(captureException).toHaveBeenCalledExactlyOnceWith(error)

    await button.click()

    await expect.poll(() => addChain).toHaveBeenCalledTimes(2)
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()
    expect(captureException).toHaveBeenCalledTimes(1)
  })
})
