import { useToggleAutoRelock } from 'app/[locale]/hemi-stake/_hooks/useToggleAutoRelock'
import { Button } from 'components/button'
import { SubmitWhenConnectedToChain } from 'components/submitWhenConnectedToChain'
import { useHemi } from 'hooks/useHemi'
import { useHemiToken } from 'hooks/useHemiToken'
import { type SubmitEvent, useState } from 'react'
import { type StakingOperationRunning } from 'types/stakingDashboard'
import { useTranslations } from 'use-intl'

import { useIsOperatingPosition } from '../../../_hooks/usePositionOperation'

import { useStakingDashboard } from './../../../_context/stakingDashboardContext'

export const RetryAutoRelock = function () {
  const [operationRunning, setOperationRunning] =
    useState<StakingOperationRunning>('idle')

  const { resetStateAfterOperation, stakingDashboardOperation } =
    useStakingDashboard()

  const { autoRelock = false, stakingPosition } = stakingDashboardOperation!
  const { tokenId } = stakingPosition!

  const hemi = useHemi()
  const t = useTranslations()
  const token = useHemiToken()

  const { mutate: runToggle } = useToggleAutoRelock({
    enable: !autoRelock,
    on(emitter, operation) {
      emitter.on('user-signed-auto-relock', () =>
        setOperationRunning('staking'),
      )
      emitter.on('auto-relock-transaction-succeeded', function () {
        if (operation.isCurrent()) {
          resetStateAfterOperation()
        }
      })
    },
    token,
    tokenId: tokenId!,
  })

  const isRunning = operationRunning === 'staking'
  const isOperatingPosition = useIsOperatingPosition({
    chainId: token.chainId,
    tokenId: tokenId!,
  })

  const handleRetry = function (e: SubmitEvent) {
    e.preventDefault()
    const started = runToggle({
      onSettled: () => setOperationRunning('staked'),
    })
    if (started) {
      setOperationRunning('staking')
    }
  }

  return (
    <form className="flex w-full [&>button]:w-full" onSubmit={handleRetry}>
      <SubmitWhenConnectedToChain
        chainId={hemi.id}
        submitButton={
          <Button disabled={isRunning || isOperatingPosition} size="small">
            {t(isRunning ? 'hemi-stake.form.staking' : 'common.try-again')}
          </Button>
        }
        submitButtonSize="small"
      />
    </form>
  )
}
