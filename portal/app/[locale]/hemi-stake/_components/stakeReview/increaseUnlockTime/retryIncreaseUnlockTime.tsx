import { useIncreaseUnlockTime } from 'app/[locale]/hemi-stake/_hooks/useIncreaseUnlockTime'
import { Button } from 'components/button'
import { SubmitWhenConnectedToChain } from 'components/submitWhenConnectedToChain'
import { useHemi } from 'hooks/useHemi'
import { useHemiToken } from 'hooks/useHemiToken'
import { type SubmitEvent, useState } from 'react'
import { type StakingOperationRunning } from 'types/stakingDashboard'
import { useTranslations } from 'use-intl'

import { useIsOperatingPosition } from '../../../_hooks/usePositionOperation'

import { useStakingDashboard } from './../../../_context/stakingDashboardContext'

export const RetryIncreaseUnlockTime = function () {
  const [operationRunning, setOperationRunning] =
    useState<StakingOperationRunning>('idle')

  const { resetStateAfterOperation, stakingDashboardOperation } =
    useStakingDashboard()

  // stakingDashboardOperation and stakingPosition will always be defined here
  const { lockupDays, stakingPosition } = stakingDashboardOperation!
  const { tokenId } = stakingPosition!

  const token = useHemiToken()

  const hemi = useHemi()
  const t = useTranslations()

  // this component tries to initiate a new operation, based on the failed one
  const { mutate: runStake } = useIncreaseUnlockTime({
    lockupDays: lockupDays!,
    on(emitter, operation) {
      emitter.on('user-signed-increase-unlock-time', () =>
        setOperationRunning('staking'),
      )
      emitter.on('increase-unlock-time-transaction-succeeded', function () {
        if (operation.isCurrent()) {
          resetStateAfterOperation()
        }
      })
      emitter.on('increase-unlock-time-settled', () =>
        setOperationRunning('staked'),
      )
    },
    token,
    tokenId: tokenId!,
  })

  const isStaking = operationRunning === 'staking'
  const isOperatingPosition = useIsOperatingPosition({
    chainId: token.chainId,
    tokenId: tokenId!,
  })

  const handleRetry = function (e: SubmitEvent) {
    e.preventDefault()
    const started = runStake()
    if (started) {
      setOperationRunning('staking')
    }
  }

  return (
    <form className="flex w-full [&>button]:w-full" onSubmit={handleRetry}>
      <SubmitWhenConnectedToChain
        chainId={hemi.id}
        submitButton={
          <Button disabled={isStaking || isOperatingPosition} size="small">
            {t(isStaking ? 'hemi-stake.form.staking' : 'common.try-again')}
          </Button>
        }
        submitButtonSize="small"
      />
    </form>
  )
}
