import { QueryClientProvider, useMutation } from '@tanstack/react-query'
import { getPositionOperationMutationKey } from 'app/[locale]/hemi-stake/_hooks/usePositionOperation'
import { useToggleAutoRelock } from 'app/[locale]/hemi-stake/_hooks/useToggleAutoRelock'
import { type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderHook } from 'vitest-browser-react'

import { createTestQueryClient } from '../../../../createTestQueryClient'

const { toggleAutoRelock } = vi.hoisted(() => ({ toggleAutoRelock: vi.fn() }))

vi.mock('@hemilabs/react-hooks/useEnsureConnectedTo', () => ({
  useEnsureConnectedTo: () => () => Promise.resolve(),
}))
vi.mock('@hemilabs/react-hooks/useNativeBalance', () => ({
  useNativeBalance: () => ({ queryKey: ['native-balance'] }),
}))
vi.mock('@hemilabs/react-hooks/useUpdateNativeBalanceAfterReceipt', () => ({
  useUpdateNativeBalanceAfterReceipt: () => vi.fn(),
}))
vi.mock('app/[locale]/hemi-stake/_context/stakingDashboardContext', () => ({
  useStakingDashboard: () => ({
    bindStakingDashboardOperation: () => ({ update: vi.fn() }),
  }),
}))
vi.mock('app/featureFlags', async importOriginal => ({
  ...(await importOriginal()),
  featureFlags: { enableHemiStakeAutoRelock: true },
}))
vi.mock('hooks/useHemiClient', async importOriginal => ({
  ...(await importOriginal()),
  useHemiWalletClient: () => ({ hemiWalletClient: {} }),
}))
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({}) }))
vi.mock('ve-hemi-actions/actions', async importOriginal => ({
  ...(await importOriginal()),
  toggleAutoRelock,
}))
vi.mock('wagmi', async importOriginal => ({
  ...(await importOriginal()),
  useAccount: () => ({
    address: '0xbb1de7bB6049a20ec360f26d468337476Ce2D38F',
  }),
}))

const token = {
  address: '0x99e3dE3817F6081B2568208337ef83295b7f591D',
  chainId: 43111,
  decimals: 18,
  name: 'Hemi',
  symbol: 'HEMI',
} as const
const tokenId = BigInt(1)

const renderToggleAutoRelock = function () {
  const { promise, resolve } = Promise.withResolvers<void>()
  toggleAutoRelock.mockReturnValue({
    emitter: { on: vi.fn() },
    promise: Promise.resolve(),
  })
  const queryClient = createTestQueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  return renderHook(
    () => ({
      otherOperation: useMutation({
        mutationFn: () => promise,
        mutationKey: getPositionOperationMutationKey({
          chainId: token.chainId,
          tokenId,
        }),
      }),
      resolve,
      toggle: useToggleAutoRelock({ enable: true, token, tokenId }),
    }),
    { wrapper },
  )
}

describe('useToggleAutoRelock', function () {
  it('does not start while another operation on the position runs', async function () {
    const { act, result } = await renderToggleAutoRelock()

    await act(() => result.current.otherOperation.mutate())

    expect(result.current.toggle.mutate()).toBe(false)

    await act(() => result.current.resolve())
    await expect.poll(() => result.current.otherOperation.isPending).toBe(false)
    expect(toggleAutoRelock).not.toHaveBeenCalled()

    expect(result.current.toggle.mutate()).toBe(true)
    await expect.poll(() => toggleAutoRelock).toHaveBeenCalledOnce()
  })
})
