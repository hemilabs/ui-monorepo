import { RetryUnlock } from 'app/[locale]/hemi-stake/_components/stakeReview/retryUnlock'
import en from 'messages/en.json'
import { type ReactNode } from 'react'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { createEmitterMutation } from '../../../../../createEmitterMutation'

const { useUnlock } = vi.hoisted(() => ({ useUnlock: vi.fn() }))

vi.mock('app/[locale]/hemi-stake/_context/stakingDashboardContext', () => ({
  useStakingDashboard: () => ({
    unlockingDashboardOperation: { stakingPosition: {} },
  }),
}))
vi.mock('app/[locale]/hemi-stake/_hooks/useUnlock', () => ({ useUnlock }))
vi.mock('components/submitWhenConnectedToChain', () => ({
  SubmitWhenConnectedToChain: ({ submitButton }: { submitButton: ReactNode }) =>
    submitButton,
}))
vi.mock('hooks/useHemi', () => ({ useHemi: () => ({ id: 43111 }) }))
vi.mock('hooks/useHemiToken', () => ({ useHemiToken: () => ({}) }))

const renderRetry = async function () {
  const mutation = createEmitterMutation()
  useUnlock.mockImplementation(mutation.hook)
  const screen = await render(
    <IntlProvider locale="en" messages={en}>
      <RetryUnlock />
    </IntlProvider>,
  )
  await screen.getByRole('button', { name: 'Try again' }).click()
  await expect
    .element(screen.getByRole('button', { name: 'Unlocking...' }))
    .toBeDisabled()
  return { mutation, screen }
}

describe('RetryUnlock', function () {
  it('should offer a retry when the mutation throws', async function () {
    const { mutation, screen } = await renderRetry()
    mutation.throwBeforeEmitter()
    await expect
      .element(screen.getByRole('button', { name: 'Try again' }))
      .toBeEnabled()
  })
})
