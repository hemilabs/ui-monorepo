import { Button } from 'components/button'
import { SubmitWhenConnectedToChain } from 'components/submitWhenConnectedToChain'
import { useHemi } from 'hooks/useHemi'
import { useHemiToken } from 'hooks/useHemiToken'
import { type SubmitEvent, useState } from 'react'
import { type StakingOperationRunning } from 'types/stakingDashboard'
import { useTranslations } from 'use-intl'

import { useStakingDashboard } from '../../_context/stakingDashboardContext'
import { useStake } from '../../_hooks/useStake'

export const RetryStake = function () {
  const [operationRunning, setOperationRunning] =
    useState<Exclude<StakingOperationRunning, 'staked'>>('idle')

  const { autoRelock, input, lockupDays, resetStateAfterOperation } =
    useStakingDashboard()

  const token = useHemiToken()

  const hemi = useHemi()
  const t = useTranslations()

  // this component tries to initiate a new stake, based on the failed one
  const { mutate: runStake } = useStake({
    autoRelock,
    input,
    lockupDays,
    on(emitter) {
      emitter.on('approve-failed', () => setOperationRunning('failed'))
      emitter.on('approve-transaction-reverted', () =>
        setOperationRunning('failed'),
      )
      emitter.on('lock-creation-failed', () => setOperationRunning('failed'))
      emitter.on('lock-creation-failed-validation', () =>
        setOperationRunning('failed'),
      )
      emitter.on('lock-creation-transaction-reverted', () =>
        setOperationRunning('failed'),
      )
      emitter.on('user-signing-approve-error', () =>
        setOperationRunning('failed'),
      )
      emitter.on('user-signing-lock-creation-error', () =>
        setOperationRunning('failed'),
      )
      emitter.on('unexpected-error', () => setOperationRunning('failed'))
      emitter.on('lock-creation-transaction-succeeded', function () {
        setOperationRunning('idle')
        resetStateAfterOperation()
      })
    },
    token,
  })

  const isStaking = operationRunning === 'staking'

  const handleRetry = function (e: SubmitEvent) {
    e.preventDefault()
    setOperationRunning('staking')
    runStake({ onError: () => setOperationRunning('idle') })
  }

  return (
    <form className="flex w-full [&>button]:w-full" onSubmit={handleRetry}>
      <SubmitWhenConnectedToChain
        chainId={hemi.id}
        submitButton={
          <Button disabled={isStaking} size="small">
            {t(isStaking ? 'hemi-stake.form.staking' : 'common.try-again')}
          </Button>
        }
        submitButtonSize="small"
      />
    </form>
  )
}
