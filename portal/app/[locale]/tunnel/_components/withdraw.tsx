import { useNativeBalance } from '@hemilabs/react-hooks/useNativeBalance'
import * as Sentry from '@sentry/react'
import { CustomTunnelsThroughPartners } from 'components/customTunnelsThroughPartners'
import { EvmFeesSummary } from 'components/evmFeesSummary'
import { FeesContainer } from 'components/feesContainer'
import { WarningIcon } from 'components/icons/warningIcon'
import { lazyWithFallback } from 'components/lazyWithFallback'
import { SetMaxEvmBalance } from 'components/setMaxBalance'
import { Spinner } from 'components/spinner'
import { useAccounts } from 'hooks/useAccounts'
import { useTokenBalance } from 'hooks/useBalance'
import { useWithdrawBitcoin } from 'hooks/useBtcTunnel'
import { useChain } from 'hooks/useChain'
import { useNetworks } from 'hooks/useNetworks'
import { useNetworkType } from 'hooks/useNetworkType'
import { useUmami } from 'hooks/useUmami'
import { useEffect, useState } from 'react'
import Skeleton from 'react-loading-skeleton'
import { useTranslations } from 'use-intl'
import { maxBigInt } from 'utils/bigint'
import { isEvmNetwork } from 'utils/chain'
import { formatBtcAddress, formatEvmAddress } from 'utils/format'
import { getTotal } from 'utils/getTotal'
import { isUserRejection } from 'utils/isUserRejection'
import { getNativeToken, isNativeToken } from 'utils/nativeToken'
import { parseTokenUnits, tunnelsThroughPartners } from 'utils/token'
import { validateSubmit } from 'utils/validateSubmit'
import { walletIsConnected } from 'utils/wallet'
import { formatUnits } from 'viem'
import { useAccount } from 'wagmi'

import { useBtcWithdrawalTunnelFees } from '../_hooks/useBtcTunnelFees'
import { useEstimateBtcWithdrawFees } from '../_hooks/useEstimateBtcWithdrawFees'
import { useEstimateWithdrawFees } from '../_hooks/useEstimateWithdrawFees'
import { useMinWithdrawalSats } from '../_hooks/useMinWithdrawalSats'
import { useReceivingBitcoinAddress } from '../_hooks/useReceivingBitcoinAddress'
import { useReceivingEvmAddress } from '../_hooks/useReceivingEvmAddress'
import {
  type EvmTunneling,
  type HemiToBitcoinTunneling,
  useTunnelState,
  type TypedTunnelState,
} from '../_hooks/useTunnelState'
import { useWithdraw } from '../_hooks/useWithdraw'

import { FormContent, TunnelForm } from './form'
import { HemiBtcFeesSummary } from './hemiBtcFeesSummary'
import { ReceivingAddress } from './receivingAddress'
import { SubmitEvmWithdrawal } from './submitEvmWithdrawal'
import { SubmitWithTwoWallets } from './submitWithTwoWallets'
import { TunnelProviderToggle } from './tunnelProviderToggle'

const WalletsConnected = lazyWithFallback(() =>
  import('./walletsConnected').then(mod => ({ default: mod.WalletsConnected })),
)

const areRequiredWalletsConnected = ({
  btcWalletRequired,
  btcWalletStatus,
  evmWalletStatus,
}: {
  btcWalletRequired: boolean
  btcWalletStatus: ReturnType<typeof useAccounts>['btcWalletStatus']
  evmWalletStatus: ReturnType<typeof useAccounts>['evmWalletStatus']
}) =>
  walletIsConnected(evmWalletStatus) &&
  (!btcWalletRequired || walletIsConnected(btcWalletStatus))

type BtcWithdrawProps = {
  state: TypedTunnelState<HemiToBitcoinTunneling>
}

const BtcWithdraw = function ({ state }: BtcWithdrawProps) {
  const [isWithdrawing, setIsWithdrawing] = useState(false)
  const [unexpectedError, setUnexpectedError] = useState(false)

  const {
    fromInput,
    fromNetworkId,
    fromToken,
    resetStateAfterOperation,
    toNetworkId,
    toToken,
    updateFromInput,
  } = state

  const { btcAddress, btcWalletStatus, evmWalletStatus } = useAccounts()
  const fromChain = useChain(fromNetworkId)!

  const {
    isError: isMinWithdrawalSatsError,
    minWithdrawalFormattedSats,
    minWithdrawalSats,
  } = useMinWithdrawalSats(fromToken)
  const isMinWithdrawalSatsLoaded = minWithdrawalSats !== undefined
  const isMinWithdrawalSatsLoading =
    !isMinWithdrawalSatsLoaded && !isMinWithdrawalSatsError
  const { data: bitcoinBalance, isSuccess: balanceLoaded } = useTokenBalance(
    fromToken.chainId,
    fromToken.address,
  )
  const t = useTranslations()
  const { track } = useUmami()
  const {
    clearWithdrawBitcoinState,
    withdrawBitcoin,
    withdrawBitcoinReceipt,
    withdrawBitcoinReceiptError,
    withdrawError,
  } = useWithdrawBitcoin()

  const amountValidation = validateSubmit({
    amountInput: fromInput,
    balance: bitcoinBalance,
    minAmount: minWithdrawalFormattedSats,
    operation: 'withdrawal',
    t,
    token: fromToken,
  })
  const { errorKey } = amountValidation

  const {
    addressError,
    canSubmitAddress,
    customAddress,
    customAddressEnabled,
    isCheckingAddress,
    isCustomAddressValid,
    receivingAddress,
    reset: resetReceivingAddress,
    setCustomAddress,
    setCustomAddressEnabled,
  } = useReceivingBitcoinAddress({
    network: toNetworkId,
    walletAddress: btcAddress,
  })

  useEffect(
    function handleSuccess() {
      if (withdrawBitcoinReceipt?.status !== 'success' || !isWithdrawing) {
        return
      }
      setIsWithdrawing(false)
      resetStateAfterOperation()
      resetReceivingAddress()
      track?.('btc - withdraw success')
    },
    [
      isWithdrawing,
      resetReceivingAddress,
      resetStateAfterOperation,
      setIsWithdrawing,
      track,
      withdrawBitcoinReceipt,
    ],
  )

  useEffect(
    function handleRejectionOrFailure() {
      if ((withdrawError || withdrawBitcoinReceiptError) && isWithdrawing) {
        setIsWithdrawing(false)
        if (withdrawBitcoinReceiptError) {
          setUnexpectedError(!isUserRejection(withdrawBitcoinReceiptError))
          if (!isUserRejection(withdrawBitcoinReceiptError)) {
            Sentry.captureException(withdrawBitcoinReceiptError)
          }
          track?.('btc - withdraw failed')
        }
        if (withdrawError) {
          setUnexpectedError(!isUserRejection(withdrawError))
          if (!isUserRejection(withdrawError)) {
            Sentry.captureException(withdrawError)
          }
        }
      }
    },
    [
      isWithdrawing,
      setIsWithdrawing,
      track,
      withdrawBitcoinReceiptError,
      withdrawError,
    ],
  )

  const amount = parseTokenUnits(fromInput, fromToken)

  const {
    btcWithdrawalFee,
    isError: isTunnelFeeError,
    isLoading: isLoadingTunnelFee,
  } = useBtcWithdrawalTunnelFees(amount)

  const handleWithdraw = function () {
    setUnexpectedError(false)
    clearWithdrawBitcoinState()
    withdrawBitcoin({
      amount,
      btcAddress: receivingAddress!,
      l1ChainId: toNetworkId,
      l2ChainId: fromNetworkId,
    })
    setIsWithdrawing(true)
    track?.('btc - withdraw started')
  }

  const calculateReceiveAmount = function () {
    if (amount === BigInt(0)) {
      return '0'
    }
    if (isTunnelFeeError) {
      return '-'
    }
    if (isLoadingTunnelFee) {
      return '...'
    }

    return formatUnits(
      maxBigInt(amount - (btcWithdrawalFee ?? BigInt(0)), BigInt(0)),
      fromToken.decimals,
    )
  }

  const btcWalletRequired = !customAddressEnabled
  const requiredWalletsConnected = areRequiredWalletsConnected({
    btcWalletRequired,
    btcWalletStatus,
    evmWalletStatus,
  })

  const canWithdraw = [
    isMinWithdrawalSatsLoaded,
    amountValidation.canSubmit,
    canSubmitAddress,
  ].every(Boolean)

  const disableForm = !canWithdraw || isWithdrawing

  const { fees: estimatedFees, isError: isEstimateFeesError } =
    useEstimateBtcWithdrawFees({
      amount,
      btcAddress: receivingAddress,
      enabled: canWithdraw,
    })

  const gas = {
    amount: formatUnits(estimatedFees, fromChain?.nativeCurrency.decimals),
    isError: isEstimateFeesError || !canWithdraw,
    label: t('common.network-gas-fee', { network: fromChain?.name }),
    token: getNativeToken(fromChain.id),
  }

  const getSubmitText = function () {
    if (isMinWithdrawalSatsLoading) {
      return <Spinner size={'small'} />
    }
    if (isWithdrawing) {
      return t('tunnel-page.submit-button.withdrawing')
    }
    return t('tunnel-page.submit-button.initiate-withdrawal')
  }

  const getValidationError = function () {
    if (isMinWithdrawalSatsLoading) {
      return undefined
    }
    if (!isMinWithdrawalSatsLoaded) {
      return t('tunnel-page.submit-button.min-withdrawal-load-failed')
    }
    return amountValidation.error ?? addressError
  }

  function renderFees() {
    if (!canWithdraw) {
      return null
    }

    return (
      <FeesContainer>
        <HemiBtcFeesSummary amount={amount} token={fromToken} />
        <EvmFeesSummary
          gas={gas}
          operationToken={fromToken}
          total={getTotal({
            fromInput,
            fromToken,
          })}
        />
      </FeesContainer>
    )
  }

  return (
    <TunnelForm
      belowForm={
        <div className="relative -translate-y-7">
          <ReceivingAddress
            address={btcAddress ? formatBtcAddress(btcAddress) : undefined}
            customAddress={customAddress}
            customAddressEnabled={customAddressEnabled}
            disabled={isWithdrawing}
            editable
            isCheckingAddress={isCheckingAddress}
            isCustomAddressValid={isCustomAddressValid}
            onCustomAddressChange={setCustomAddress}
            onCustomAddressEnabledChange={setCustomAddressEnabled}
            placeholder={t('tunnel-page.form.custom-address-placeholder')}
            receivingText={t('tunnel-page.form.bitcoin-receiving-address')}
            tooltipText={t(
              'tunnel-page.form.bitcoin-receiving-address-description',
              {
                symbol: toToken.symbol,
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
            requiredWalletsConnected && balanceLoaded ? errorKey : undefined
          }
          isRunningOperation={isWithdrawing}
          setMaxBalanceButton={
            <SetMaxEvmBalance
              disabled={isWithdrawing}
              gas={estimatedFees}
              onSetMaxBalance={maxBalance => updateFromInput(maxBalance)}
              token={fromToken}
            />
          }
          tunnelState={state}
        />
      }
      onSubmit={disableForm ? undefined : handleWithdraw}
      submitButton={
        <div className="flex w-full flex-col gap-y-2">
          {unexpectedError && (
            <p className="text-sm text-rose-500">
              {t('common.unexpected-error')}
            </p>
          )}
          <SubmitWithTwoWallets
            btcWalletRequired={btcWalletRequired}
            disabled={disableForm}
            text={getSubmitText()}
            validationError={getValidationError()}
          />
        </div>
      }
    />
  )
}

type EvmWithdrawProps = {
  state: TypedTunnelState<EvmTunneling>
}

const EvmWithdraw = function ({ state }: EvmWithdrawProps) {
  const [isPartnersDrawerOpen, setIsPartnersDrawerOpen] = useState(false)

  const t = useTranslations()

  const {
    fromInput,
    fromNetworkId,
    fromToken,
    providerType,
    resetStateAfterOperation,
    toggleTunnelProviderType,
    toNetworkId,
    toToken,
    updateFromInput,
  } = state

  const { address, status } = useAccount()

  const { addressError, receivingAddress, ...customAddressProps } =
    useReceivingEvmAddress(state)

  const operatesNativeToken = isNativeToken(fromToken)

  const fromChain = useChain(fromNetworkId)!
  const toChain = useChain(toNetworkId)!

  const {
    data: walletNativeTokenBalance,
    isSuccess: nativeTokenBalanceLoaded,
  } = useNativeBalance(fromToken.chainId)

  const { data: walletTokenBalance, isSuccess: tokenBalanceLoaded } =
    useTokenBalance(fromToken.chainId, fromToken.address)

  const [networkType] = useNetworkType()
  const isMainnet = networkType === 'mainnet'

  const {
    canSubmit,
    error: validationError,
    errorKey,
  } = validateSubmit({
    amountInput: fromInput,
    balance: operatesNativeToken
      ? walletNativeTokenBalance?.value
      : walletTokenBalance,
    operation: 'withdrawal',
    t,
    token: fromToken,
  })

  const { fees: withdrawGasFees, isError: isEstimateFeesError } =
    useEstimateWithdrawFees({
      amount: parseTokenUnits(fromInput, fromToken),
      fromToken,
      l1ChainId: toToken.chainId,
      to: receivingAddress,
    })

  const { isPending: isWithdrawing, mutate: withdraw } = useWithdraw({
    fromInput,
    fromToken,
    on(emitter) {
      emitter.on('withdraw-transaction-succeeded', () =>
        resetStateAfterOperation(),
      )
    },
    to: receivingAddress,
    toToken,
  })

  const gas = {
    amount: formatUnits(withdrawGasFees, fromChain?.nativeCurrency.decimals),
    isError: isEstimateFeesError,
    label: t('common.network-gas-fee', { network: fromChain?.name }),
    token: getNativeToken(fromChain.id),
  }

  const totalDeposit = operatesNativeToken
    ? getTotal({
        fees: withdrawGasFees,
        fromInput,
        fromToken,
      })
    : getTotal({
        fromInput,
        fromToken,
      })

  const balanceLoaded = nativeTokenBalanceLoaded || tokenBalanceLoaded
  const canWithdraw =
    canSubmit &&
    !tunnelsThroughPartners(fromToken) &&
    receivingAddress !== undefined

  function renderFees() {
    if (!canWithdraw) {
      return null
    }

    return (
      <FeesContainer>
        <EvmFeesSummary
          gas={gas}
          operationToken={fromToken}
          total={totalDeposit}
        />
      </FeesContainer>
    )
  }

  function renderBelowForm() {
    if (providerType !== 'native' || tunnelsThroughPartners(fromToken)) {
      return null
    }

    return (
      <div className="relative -translate-y-7">
        <ReceivingAddress
          {...customAddressProps}
          address={address ? formatEvmAddress(address) : undefined}
          disabled={isWithdrawing}
          editable
          placeholder={t('tunnel-page.form.evm-custom-address-placeholder')}
          receivingText={t('tunnel-page.form.evm-receiving-address', {
            network: toChain.name,
          })}
          tooltipText={t('tunnel-page.form.evm-receiving-address-description', {
            symbol: toToken.symbol,
          })}
        />
        {renderFees()}
      </div>
    )
  }

  function RenderBottomSection() {
    if (!isMainnet || providerType !== 'native') {
      return null
    }

    return (
      <span className="mt-1 flex items-center justify-center gap-x-2 text-center text-sm font-medium text-neutral-500">
        <WarningIcon className="shrink-0 text-neutral-400" />
        {t('tunnel-page.form.withdrawing-funds-time-warning')}
      </span>
    )
  }

  function RenderTunnelProviderToggle() {
    if (!isMainnet) {
      return null
    }

    return (
      <TunnelProviderToggle
        fromNetworkId={fromNetworkId}
        providerType={providerType}
        toNetworkId={toNetworkId}
        toggleTunnelProviderType={toggleTunnelProviderType}
      />
    )
  }

  function RenderSubmitButton() {
    if (providerType !== 'native') {
      return null
    }

    return (
      <SubmitEvmWithdrawal
        canWithdraw={canWithdraw}
        fromToken={fromToken}
        isWithdrawing={isWithdrawing}
        setIsPartnersDrawerOpen={setIsPartnersDrawerOpen}
        validationError={validationError ?? addressError}
      />
    )
  }

  return (
    <>
      <TunnelForm
        belowForm={renderBelowForm()}
        bottomSection={<RenderBottomSection />}
        formContent={
          <FormContent
            errorKey={
              walletIsConnected(status) && balanceLoaded ? errorKey : undefined
            }
            isRunningOperation={isWithdrawing}
            provider={<RenderTunnelProviderToggle />}
            setMaxBalanceButton={
              <SetMaxEvmBalance
                disabled={isWithdrawing}
                gas={withdrawGasFees}
                onSetMaxBalance={maxBalance => updateFromInput(maxBalance)}
                token={fromToken}
              />
            }
            tunnelState={{
              ...state,
              updateFromToken(from) {
                if (tunnelsThroughPartners(from)) {
                  setIsPartnersDrawerOpen(true)
                }
                state.updateFromToken(from)
              },
            }}
          />
        }
        onSubmit={canWithdraw ? withdraw : undefined}
        submitButton={<RenderSubmitButton />}
      />
      {isPartnersDrawerOpen && (
        <CustomTunnelsThroughPartners
          fromToken={fromToken}
          onClose={() => setIsPartnersDrawerOpen(false)}
          operation="withdraw"
          toToken={toToken}
        />
      )}
    </>
  )
}

export const Withdraw = function ({
  state,
}: {
  state: ReturnType<typeof useTunnelState>
}) {
  const { toNetworkId } = state
  const toChain = useNetworks().remoteNetworks.find(n => n.id === toNetworkId)

  if (!toChain) {
    return (
      <Skeleton
        className="h-[475px] max-w-[536px]"
        containerClassName="flex justify-center"
      />
    )
  }
  // Typescript can't infer it, but we can cast these safely
  if (isEvmNetwork(toChain)) {
    return <EvmWithdraw state={state as TypedTunnelState<EvmTunneling>} />
  }
  return (
    <BtcWithdraw state={state as TypedTunnelState<HemiToBitcoinTunneling>} />
  )
}
