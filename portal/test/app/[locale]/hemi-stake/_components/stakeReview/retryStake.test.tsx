import { RetryStake } from 'app/[locale]/hemi-stake/_components/stakeReview/retryStake'
import en from 'messages/en.json'
import { type ReactNode } from 'react'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

import { createEmitterMutation } from '../../../../../createEmitterMutation'

const { useStake } = vi.hoisted(() => ({ useStake: vi.fn() }))

vi.mock('app/[locale]/hemi-stake/_context/stakingDashboardContext', () => ({
  useStakingDashboard: () => ({ resetStateAfterOperation: vi.fn() }),
}))
vi.mock('app/[locale]/hemi-stake/_hooks/useStake', () => ({ useStake }))
vi.mock('components/submitWhenConnectedToChain', () => ({
  SubmitWhenConnectedToChain: ({ submitButton }: { submitButton: ReactNode }) =>
    submitButton,
}))
vi.mock('hooks/useHemi', () => ({ useHemi: () => ({ id: 43111 }) }))
vi.mock('hooks/useHemiToken', () => ({ useHemiToken: () => ({}) }))

const renderRetry = async function () {
  const mutation = createEmitterMutation()
  useStake.mockImplementation(mutation.hook)
  const screen = await render(
    <IntlProvider locale="en" messages={en}>
      <RetryStake />
    </IntlProvider>,
  )
  await screen.getByRole('button', { name: 'Try again' }).click()
  await expect
    .element(screen.getByRole('button', { name: 'Staking...' }))
    .toBeDisabled()
  return { mutation, screen }
}

describe('RetryStake', function () {
  it.each([
    'approve-failed',
    'lock-creation-failed',
    'lock-creation-failed-validation',
  ])('should offer a retry after %s', async function (event) {
    const { mutation, screen } = await renderRetry()
    mutation.emit(event)
    await expect
      .element(screen.getByRole('button', { name: 'Try again' }))
      .toBeEnabled()
  })

  it('should offer a retry when the mutation throws', async function () {
    const { mutation, screen } = await renderRetry()
    mutation.throwBeforeEmitter()
    await expect
      .element(screen.getByRole('button', { name: 'Try again' }))
      .toBeEnabled()
  })
})
