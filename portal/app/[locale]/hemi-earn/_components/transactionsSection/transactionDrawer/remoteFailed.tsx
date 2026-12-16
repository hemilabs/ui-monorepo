import { type RetryRequestEvents } from '@vetro-protocol/hemi-earn'
import { Button } from 'components/button'
import { SubmitWhenConnected } from 'components/submitWhenConnected'
import { type EventEmitter } from 'events'
import { type MouseEvent, type ReactNode } from 'react'
import { useTranslations } from 'use-intl'

import { useCanDepositForTransaction } from '../../../_hooks/useCanDeposit'
import {
  useCancelRequest,
  useRetryRequest,
} from '../../../_hooks/useRemoteFailedActions'
import { useRemoteFailedState } from '../../../_hooks/useRemoteFailedState'
import { depositBlockReasons } from '../../../_utils/depositGate'
import { resolveRecoveryActions } from '../../../_utils/recoveryActions'
import { remoteFailedSettlement } from '../../../_utils/settlement'
import { type EarnSettlement, type EarnTransaction } from '../../../types'
import { TransferIncompleteBanner } from '../../transferIncomplete'

import { useTxDrawerQueryString } from './useTxDrawerQueryString'

type RecoveryConfig = {
  idleKey: 'retry' | 'return-funds' | 'return-share-tokens'
  kind: EarnSettlement['kind']
  mutation: ReturnType<typeof useRetryRequest>
  pendingKey:
    | 'status.retrying'
    | 'status.returning-funds'
    | 'status.returning-share-tokens'
  primary: boolean
}

const RecoveryButton = function ({
  config,
  disabled,
  marker,
}: {
  config: RecoveryConfig
  disabled: boolean
  marker: EarnSettlement | undefined
}) {
  const t = useTranslations('hemi-earn.transactions')
  const own = marker?.kind === config.kind ? marker : undefined
  const pending = config.mutation.isPending || (!!own && !own.failed)

  const onClick = function (e: MouseEvent) {
    e.stopPropagation()
    if (!disabled) config.mutation.mutate()
  }

  return (
    <Button
      disabled={disabled}
      onClick={onClick}
      size="small"
      type="button"
      variant={config.primary ? 'primary' : 'secondary'}
    >
      {pending ? t(config.pendingKey) : t(config.idleKey)}
    </Button>
  )
}

export const RemoteFailedCta = function ({
  fallback = null,
  fullWidth = true,
  redirectOnSign = false,
  transaction,
}: {
  fallback?: ReactNode
  fullWidth?: boolean
  redirectOnSign?: boolean
  transaction: EarnTransaction
}) {
  const [, setTxDrawerQueryString] = useTxDrawerQueryString()
  const { category, show } = useRemoteFailedState(transaction)
  const {
    canDeposit,
    isPending: isDepositGatePending,
    reason,
  } = useCanDepositForTransaction(transaction)

  const on = redirectOnSign
    ? (emitter: EventEmitter<RetryRequestEvents>) =>
        emitter.on('user-signed-tx', () =>
          setTxDrawerQueryString(transaction.requestTxHash),
        )
    : undefined

  const retry = useRetryRequest({ on, transaction })
  const cancel = useCancelRequest({ on, transaction })

  const marker = remoteFailedSettlement(transaction.settlement)
  const { cancelOnly, retryBlocked } = resolveRecoveryActions({
    canDeposit,
    category,
    isDeposit: transaction.kind === 'DEPOSIT',
    reason,
  })
  const retryConfig: RecoveryConfig = {
    idleKey: 'retry',
    kind: 'RETRY',
    mutation: retry,
    pendingKey: 'status.retrying',
    primary: true,
  }
  const cancelConfig: RecoveryConfig = {
    idleKey:
      transaction.kind === 'DEPOSIT' ? 'return-funds' : 'return-share-tokens',
    kind: 'CANCEL_REQUEST',
    mutation: cancel,
    pendingKey:
      transaction.kind === 'DEPOSIT'
        ? 'status.returning-funds'
        : 'status.returning-share-tokens',
    primary: cancelOnly,
  }
  const configs = cancelOnly ? [cancelConfig] : [retryConfig, cancelConfig]
  const anyPending = [retryConfig, cancelConfig].some(
    c => c.mutation.isPending || (marker?.kind === c.kind && !marker.failed),
  )

  if (!show || isDepositGatePending) {
    return <>{fallback}</>
  }

  return (
    <SubmitWhenConnected
      submitButton={
        <div
          className={
            fullWidth ? 'flex w-full gap-x-2 [&>button]:flex-1' : 'flex gap-x-2'
          }
        >
          {configs.map(config => (
            <RecoveryButton
              config={config}
              disabled={anyPending || (config.kind === 'RETRY' && retryBlocked)}
              key={config.kind}
              marker={marker}
            />
          ))}
        </div>
      }
      submitButtonSize="small"
    />
  )
}

export const RemoteFailedBanner = function ({
  transaction,
}: {
  transaction: EarnTransaction | undefined
}) {
  const t = useTranslations('hemi-earn.transactions.banner')
  const tCommon = useTranslations('common')
  const { category, show } = useRemoteFailedState(transaction)
  const { reason } = useCanDepositForTransaction(transaction)

  if (!show || !transaction) {
    return null
  }
  const blockedDepositReason =
    transaction.kind === 'DEPOSIT' ? reason : undefined
  const noteKey =
    blockedDepositReason && depositBlockReasons[blockedDepositReason].noteKey
  const suffix = transaction.kind === 'DEPOSIT' ? '-deposit' : ''
  const variant = category === 'slippage' ? '-slippage' : ''
  return (
    <TransferIncompleteBanner
      heading={t(`remote-failed.heading${variant}${suffix}`)}
      note={
        blockedDepositReason &&
        (noteKey === undefined ? tCommon('unexpected-error') : t(noteKey))
      }
      requestTxHash={transaction.requestTxHash}
    />
  )
}
