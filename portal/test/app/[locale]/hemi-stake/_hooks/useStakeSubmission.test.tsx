import { useStakeSubmission } from 'app/[locale]/hemi-stake/_hooks/useStakeSubmission'
import en from 'messages/en.json'
import { type ReactNode } from 'react'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { renderHook } from 'vitest-browser-react'

import { createEmitterMutation } from '../../../../createEmitterMutation'

const { useStake } = vi.hoisted(() => ({ useStake: vi.fn() }))

vi.mock('app/[locale]/hemi-stake/_context/stakingDashboardContext', () => ({
  useStakingDashboard: () => ({
    resetStateAfterOperation: vi.fn(),
    startStakingDashboardOperation: vi.fn(),
  }),
}))
vi.mock('app/[locale]/hemi-stake/_hooks/useEstimateCreateLockFees', () => ({
  useEstimateCreateLockFees: () => ({ fees: BigInt(0), isError: false }),
}))
vi.mock('app/[locale]/hemi-stake/_hooks/useStake', () => ({ useStake }))
vi.mock('hooks/useBalance', () => ({
  useTokenBalance: () => ({ balance: BigInt(0), isSuccess: false }),
}))
vi.mock('hooks/useEstimateApproveErc20Fees', () => ({
  useEstimateApproveErc20Fees: () => ({ fees: BigInt(0), isError: false }),
}))
vi.mock('hooks/useHemi', () => ({
  useHemi: () => ({ id: 43111, nativeCurrency: { decimals: 18 } }),
}))
vi.mock('hooks/useHemiToken', () => ({
  useHemiToken: () => ({
    address: '0x99e3dE3817F6081B2568208337ef83295b7f591D',
    chainId: 43111,
    decimals: 18,
    symbol: 'HEMI',
  }),
}))
vi.mock('hooks/useNeedsApproval', () => ({
  useNeedsApproval: () => ({ needsApproval: true }),
}))
vi.mock('wagmi', async importOriginal => ({
  ...(await importOriginal()),
  useAccount: () => ({ status: 'connected' }),
}))

const wrapper = ({ children }: { children: ReactNode }) => (
  <IntlProvider locale="en" messages={en}>
    {children}
  </IntlProvider>
)

describe('useStakeSubmission', function () {
  it('should go back to idle when the mutation throws', async function () {
    const mutation = createEmitterMutation()
    useStake.mockImplementation(mutation.hook)
    const { act, result } = await renderHook(
      () =>
        useStakeSubmission({ autoRelock: false, input: '1', lockupDays: 30 }),
      { wrapper },
    )

    await act(() => result.current.submit())
    expect(result.current.operationRunning).toBe('approving')

    await act(() => mutation.throwBeforeEmitter())
    expect(result.current.operationRunning).toBe('idle')
  })
})
