import { QueryClientProvider } from '@tanstack/react-query'
import { GlobalContext } from 'btc-wallet/context/globalContext'
import { useSwitchChain } from 'hooks/useSwitchChain'
import { type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderHook } from 'vitest-browser-react'

import { createTestQueryClient } from '../createTestQueryClient'

const { switchEvmChain, switchNetwork } = vi.hoisted(() => ({
  switchEvmChain: vi.fn(),
  switchNetwork: vi.fn(),
}))

vi.mock('btc-wallet/hooks/useAccount', () => ({
  useAccount: () => ({ chainId: 'livenet' }),
}))
vi.mock('btc-wallet/hooks/useConfig', () => ({
  useConfig: () => ({ chains: [{ id: 'testnet' }] }),
}))
vi.mock('wagmi', () => ({
  useChains: () => [{ id: 743111 }],
  useSwitchChain: () => ({ switchChain: switchEvmChain }),
}))

describe('useSwitchChain', function () {
  it.each(['testnet', 743111])(
    'forwards asynchronous errors when switching to %s',
    async function (chainId) {
      const error = new Error('Switch failed')
      if (typeof chainId === 'number') {
        switchEvmChain.mockImplementationOnce(function (_, { onError }) {
          queueMicrotask(() => onError(error))
        })
      } else {
        switchNetwork.mockRejectedValueOnce(error)
      }
      const queryClient = createTestQueryClient()
      const onError = vi.fn()
      const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          <GlobalContext.Provider
            value={{
              connectionStatus: 'connected',
              currentConnector: {
                onAccountsChanged: () => () => undefined,
                switchNetwork,
              },
            }}
          >
            {children}
          </GlobalContext.Provider>
        </QueryClientProvider>
      )
      const { act, result } = await renderHook(useSwitchChain, { wrapper })

      await act(() => result.current.switchChain({ chainId }, { onError }))

      await expect.poll(() => onError).toHaveBeenCalledOnce()
      expect(onError.mock.calls[0][0]).toBe(error)
    },
  )
})
