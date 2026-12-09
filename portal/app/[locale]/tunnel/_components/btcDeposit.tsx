import { useDebounce } from '@hemilabs/react-hooks/useDebounce'
import * as Sentry from '@sentry/react'
import { lazyWithFallback } from 'components/lazyWithFallback'
import { SetMaxBtcBalance } from 'components/setMaxBalance'
import { Spinner } from 'components/spinner'
import { useAccounts } from 'hooks/useAccounts'
import { useBitcoin } from 'hooks/useBitcoin'
import { useBitcoinBalance } from 'hooks/useBitcoinBalance'
import { useDepositBitcoin } from 'hooks/useBtcTunnel'
import { useUmami } from 'hooks/useUmami'
import { useEffect, useState } from 'react'
import { useTranslations } from 'use-intl'
import { maxBigInt } from 'utils/bigint'
import { formatEvmAddress } from 'utils/format'
import { isUserRejection } from 'utils/isUserRejection'
import { parseTokenUnits } from 'utils/token'
import { validateSubmit } from 'utils/validateSubmit'
import { walletIsConnected } from 'utils/wallet'
import { formatUnits } from 'viem'

import { useBtcDepositTunnelFees } from '../_hooks/useBtcTunnelFees'
import { useMinDepositSats } from '../_hooks/useMinDepositSats'
import { BtcToHemiTunneling, TypedTunnelState } from '../_hooks/useTunnelState'

import { BtcFees } from './btcFees'
import { FormContent, TunnelForm } from './form'
import { ReceivingAddress } from './receivingAddress'
import { SubmitWithTwoWallets } from './submitWithTwoWallets'

const WalletsConnected = lazyWithFallback(() =>
  import('./walletsConnected').then(mod => ({ default: mod.WalletsConnected })),
)

type BtcDepositProps = {
  state: TypedTunnelState<BtcToHemiTunneling>
}

const canDepositBitcoin = ({
  canSubmit,
  evmAddress,
  isBitcoinChainConnected,
  isMinDepositSatsLoaded,
}: {
  canSubmit: boolean
  evmAddress: string | undefined
  isBitcoinChainConnected: boolean
  isMinDepositSatsLoaded: boolean
}) =>
  isMinDepositSatsLoaded && canSubmit && !!evmAddress && isBitcoinChainConnected

export const BtcDeposit = function ({ state }: BtcDepositProps) {
  const [isDepositing, setIsDepositing] = useState(false)
  const [unexpectedError, setUnexpectedError] = useState(false)

  const {
    fromInput,
    fromNetworkId,
    fromToken,
    resetStateAfterOperation,
    toNetworkId,
    updateFromInput,
  } = state

  const { btcChainId, btcWalletStatus, evmAddress } = useAccounts()
  const { balance, isSuccess: balanceLoaded } = useBitcoinBalance()
  const {
    isError: isMinDepositSatsError,
    minDepositFormattedSats,
    minDepositSats,
  } = useMinDepositSats()
  const isMinDepositSatsLoaded = minDepositSats !== undefined
  const isMinDepositSatsLoading =
    !isMinDepositSatsLoaded && !isMinDepositSatsError
  const t = useTranslations()
  const { track } = useUmami()
  const bitcoin = useBitcoin()

  const {
    canSubmit,
    error: amountError,
    errorKey,
  } = validateSubmit({
    amountInput: fromInput,
    balance: BigInt(balance?.confirmed ?? 0),
    minAmount: minDepositFormattedSats,
    operation: 'deposit',
    t,
    token: fromToken,
  })

  const getValidationError = function () {
    if (isMinDepositSatsLoading) {
      return undefined
    }
    if (!isMinDepositSatsLoaded) {
      return t('tunnel-page.submit-button.min-deposit-load-failed')
    }
    return amountError
  }

  const isBitcoinChainConnected = btcChainId === bitcoin.id

  const canDeposit = canDepositBitcoin({
    canSubmit,
    evmAddress,
    isBitcoinChainConnected,
    isMinDepositSatsLoaded,
  })

  const debouncedFromInput = useDebounce(fromInput, 300)
  const amountBigInt = parseTokenUnits(debouncedFromInput, fromToken)

  const {
    btcDepositFee,
    isError: isTunnelFeeError,
    isLoading: isLoadingTunnelFee,
  } = useBtcDepositTunnelFees(amountBigInt)

  const {
    clearDepositState,
    depositBitcoin,
    depositError,
    depositReceipt,
    depositReceiptError,
  } = useDepositBitcoin()

  useEffect(
    function handleSuccess() {
      if (!depositReceipt?.status.confirmed || !isDepositing) {
        return
      }
      setIsDepositing(false)
      resetStateAfterOperation()
      track?.('btc - dep success')
    },
    [
      depositReceipt,
      isDepositing,
      resetStateAfterOperation,
      setIsDepositing,
      track,
    ],
  )

  useEffect(
    function handleRejectionOrFailure() {
      if (isDepositing && (depositError || depositReceiptError)) {
        setIsDepositing(false)
        if (depositReceiptError) {
          setUnexpectedError(!isUserRejection(depositReceiptError))
          if (!isUserRejection(depositReceiptError)) {
            Sentry.captureException(depositReceiptError)
          }
          track?.('btc - dep failed')
        }
        if (depositError) {
          setUnexpectedError(!isUserRejection(depositError))
          if (!isUserRejection(depositError)) {
            Sentry.captureException(depositError)
          }
        }
      }
    },
    [depositError, depositReceiptError, isDepositing, setIsDepositing, track],
  )

  const handleDeposit = function () {
    if (!canDeposit) {
      return
    }
    setUnexpectedError(false)
    clearDepositState()
    setIsDepositing(true)
    depositBitcoin({
      hemiAddress: evmAddress!,
      l1ChainId: fromNetworkId,
      l2ChainId: toNetworkId,
      satoshis: Number(parseTokenUnits(fromInput, fromToken)),
    })
    track?.('btc - dep started')
  }

  const calculateReceiveAmount = function () {
    if (amountBigInt === BigInt(0)) {
      return '0'
    }
    if (isTunnelFeeError) {
      return '-'
    }
    if (isLoadingTunnelFee) {
      return '...'
    }

    return formatUnits(
      maxBigInt(amountBigInt - (btcDepositFee ?? BigInt(0)), BigInt(0)),
      fromToken.decimals,
    )
  }

  const getSubmitText = function () {
    if (isMinDepositSatsLoading) {
      return <Spinner size={'small'} />
    }
    return isDepositing ? t('common.depositing') : t('common.deposit')
  }

  function renderFees() {
    if (!canDeposit || amountBigInt === BigInt(0)) {
      return null
    }

    return <BtcFees amount={amountBigInt} />
  }

  return (
    <TunnelForm
      belowForm={
        <div className="relative -translate-y-7">
          <ReceivingAddress
            address={evmAddress ? formatEvmAddress(evmAddress) : undefined}
            editable={false}
            receivingText={t('tunnel-page.form.hemi-receiving-address')}
            tooltipText={t(
              'tunnel-page.form.hemi-receiving-address-description',
              {
                symbol: state.fromToken.symbol,
              },
            )}
          />
          {renderFees()}
        </div>
      }
      bottomSection={<WalletsConnected />}
      formContent={
        <FormContent
          calculateReceiveAmount={calculateReceiveAmount}
          errorKey={
            walletIsConnected(btcWalletStatus) && balanceLoaded
              ? errorKey
              : undefined
          }
          isRunningOperation={isDepositing}
          setMaxBalanceButton={
            <SetMaxBtcBalance
              disabled={isDepositing}
              onSetMaxBalance={maxBalance => updateFromInput(maxBalance)}
              token={fromToken}
            />
          }
          tunnelState={state}
        />
      }
      onSubmit={handleDeposit}
      submitButton={
        <div className="flex w-full flex-col gap-y-2">
          {unexpectedError && (
            <p className="text-sm text-rose-500">
              {t('common.unexpected-error')}
            </p>
          )}
          <SubmitWithTwoWallets
            btcWalletRequired
            disabled={!canDeposit || isDepositing}
            text={getSubmitText()}
            validationError={getValidationError()}
          />
        </div>
      }
    />
  )
}
