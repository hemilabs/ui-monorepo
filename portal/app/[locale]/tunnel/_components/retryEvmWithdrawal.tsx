import { Button } from 'components/button'
import { useToken } from 'hooks/useToken'
import { type SubmitEvent, useContext } from 'react'
import Skeleton from 'react-loading-skeleton'
import { EvmToken } from 'types/token'
import { ToEvmWithdrawOperation } from 'types/tunnel'
import { useTranslations } from 'use-intl'
import { type Address, formatUnits } from 'viem'

import { ToEvmWithdrawalContext } from '../_context/toEvmWithdrawalContext'
import { useWithdraw } from '../_hooks/useWithdraw'

import { DrawerCallToAction } from './reviewOperation/drawerCallToAction'

type Props = {
  withdrawal: ToEvmWithdrawOperation
}

const Retry = function ({
  fromToken,
  toToken,
  withdrawal,
}: Props & {
  fromToken: EvmToken
  toToken: EvmToken
}) {
  const [operationStatus, setOperationStatus] = useContext(
    ToEvmWithdrawalContext,
  )

  const t = useTranslations('tunnel-page.submit-button')

  // this component tries to initiate a new withdrawal, based on the failed one
  const { mutate: withdraw } = useWithdraw({
    fromInput: formatUnits(
      BigInt(withdrawal.amount),
      fromToken.decimals,
    ).toString(),
    fromToken,
    on(emitter) {
      emitter.on('user-signing-withdraw-error', () =>
        setOperationStatus('rejected'),
      )
      emitter.on('withdraw-failed', () => setOperationStatus('failed'))
      emitter.on('withdraw-failed-validation', () =>
        setOperationStatus('failed'),
      )
      emitter.on('withdraw-transaction-reverted', () =>
        setOperationStatus('failed'),
      )
      emitter.on('unexpected-error', () => setOperationStatus('failed'))
    },
    to: withdrawal.to as Address,
    toToken,
  })

  const isWithdrawing = operationStatus === 'withdrawing'

  const handleRetry = function (e: SubmitEvent) {
    e.preventDefault()
    setOperationStatus('withdrawing')
    withdraw(undefined, { onError: () => setOperationStatus('failed') })
  }

  return (
    <DrawerCallToAction
      onSubmit={handleRetry}
      submitButton={
        <Button disabled={isWithdrawing} size="small">
          {t(isWithdrawing ? 'withdrawing' : 'try-again')}
        </Button>
      }
    />
  )
}

export const RetryEvmWithdrawal = function ({ withdrawal }: Props) {
  const { data: toToken } = useToken({
    address: withdrawal.l1Token,
    chainId: withdrawal.l1ChainId,
  })

  const { data: fromToken } = useToken({
    address: withdrawal.l2Token,
    chainId: withdrawal.l2ChainId,
  })

  if (!fromToken || !toToken) {
    return <Skeleton className="h-8 w-full" />
  }

  return (
    <Retry
      fromToken={fromToken as EvmToken}
      toToken={toToken as EvmToken}
      withdrawal={withdrawal}
    />
  )
}
