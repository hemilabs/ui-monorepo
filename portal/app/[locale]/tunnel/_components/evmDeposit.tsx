import { useNativeBalance } from '@hemilabs/react-hooks/useNativeBalance'
import { CustomTunnelsThroughPartners } from 'components/customTunnelsThroughPartners'
import { EvmFeesSummary } from 'components/evmFeesSummary'
import { ExtraApproval } from 'components/extraApproval'
import { FeesContainer } from 'components/feesContainer'
import { SetMaxEvmBalance } from 'components/setMaxBalance'
import { useTokenBalance } from 'hooks/useBalance'
import { useChain } from 'hooks/useChain'
import { useEstimateApproveErc20Fees } from 'hooks/useEstimateApproveErc20Fees'
import { useNeedsApproval } from 'hooks/useNeedsApproval'
import { useNetworkType } from 'hooks/useNetworkType'
import { useState } from 'react'
import { useTranslations } from 'use-intl'
import { getL1StandardBridgeAddress } from 'utils/chain'
import { formatEvmAddress } from 'utils/format'
import { getTotal } from 'utils/getTotal'
import { getNativeToken, isNativeToken } from 'utils/nativeToken'
import { parseTokenUnits, tunnelsThroughPartners } from 'utils/token'
import { validateSubmit } from 'utils/validateSubmit'
import { walletIsConnected } from 'utils/wallet'
import { formatUnits } from 'viem'
import { useAccount as useEvmAccount } from 'wagmi'

import { useDeposit } from '../_hooks/useDeposit'
import { useEstimateDepositFees } from '../_hooks/useEstimateDepositFees'
import { useReceivingEvmAddress } from '../_hooks/useReceivingEvmAddress'
import { EvmTunneling, TypedTunnelState } from '../_hooks/useTunnelState'

import { EthFundingOptions } from './ethFundingOptions'
import { FormContent, TunnelForm } from './form'
import { ReceivingAddress } from './receivingAddress'
import { SubmitEvmDeposit } from './submitEvmDeposit'
import { TunnelProviderToggle } from './tunnelProviderToggle'

type OperationRunning = 'idle' | 'approving' | 'depositing'

type EvmDepositProps = {
  state: TypedTunnelState<EvmTunneling>
}

export const EvmDeposit = function ({ state }: EvmDepositProps) {
  // use this to be able to show state boxes before user confirmation (mutation isn't finished)
  const [operationRunning, setOperationRunning] =
    useState<OperationRunning>('idle')

  // use this state to toggle the Erc20 token approval
  const [extendedErc20Approval, setExtendedErc20Approval] = useState(false)
  const [isPartnersDrawerOpen, setIsPartnersDrawerOpen] = useState(false)
  const [networkType] = useNetworkType()
  const isMainnet = networkType === 'mainnet'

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

  const amount = parseTokenUnits(fromInput, fromToken)

  const { address, status } = useEvmAccount()

  const { addressError, receivingAddress, ...customAddressProps } =
    useReceivingEvmAddress(state)

  const operatesNativeToken = isNativeToken(fromToken)

  const {
    data: walletNativeTokenBalance,
    fetchStatus: nativeBalanceFetchStatus,
    isPlaceholderData: isNativeBalancePlaceholder,
    isSuccess: nativeTokenBalanceLoaded,
  } = useNativeBalance(fromToken.chainId)

  const l1StandardBridgeAddress = getL1StandardBridgeAddress(fromToken.chainId)

  const { isAllowanceError, isAllowanceLoading, needsApproval } =
    useNeedsApproval({
      address: fromToken.address,
      amount,
      chainId: fromToken.chainId,
      spender: l1StandardBridgeAddress,
    })

  const { data: walletTokenBalance, isSuccess: tokenBalanceLoaded } =
    useTokenBalance(fromToken.chainId, fromToken.address)

  const fromChain = useChain(fromNetworkId)

  const {
    canSubmit,
    error: validationError,
    errorKey,
  } = validateSubmit({
    amountInput: fromInput,
    balance: operatesNativeToken
      ? walletNativeTokenBalance?.value
      : walletTokenBalance,
    operation: 'deposit',
    t,
    token: fromToken,
  })

  const { fees: approvalTokenGasFees, isError: isApprovalTokenGasFeesError } =
    useEstimateApproveErc20Fees({
      amount,
      spender: l1StandardBridgeAddress,
      token: fromToken,
    })

  const { fees: depositGasFees, isError: isDepositGasFeesError } =
    useEstimateDepositFees({
      amount,
      fromToken,
      to: receivingAddress,
      toToken,
    })

  const { isPending: isRunningOperation, mutate: deposit } = useDeposit({
    extendedErc20Approval,
    fromInput,
    fromToken,
    on(emitter) {
      emitter.on('approve-transaction-succeeded', () =>
        setOperationRunning('depositing'),
      )
      emitter.on('deposit-transaction-succeeded', function () {
        resetStateAfterOperation()
        setExtendedErc20Approval(false)
      })
      emitter.on('deposit-settled', () => setOperationRunning('idle'))
    },
    to: receivingAddress,
    toToken,
  })

  const handleDeposit = function () {
    deposit(undefined, { onError: () => setOperationRunning('idle') })
    if (needsApproval) {
      setOperationRunning('approving')
    } else {
      setOperationRunning('depositing')
    }
  }

  const getTotalDeposit = () =>
    operatesNativeToken
      ? getTotal({
          fees: depositGasFees,
          fromInput,
          fromToken,
        })
      : getTotal({
          fromInput,
          fromToken,
        })

  const getGas = () => ({
    amount: formatUnits(
      depositGasFees + (needsApproval ? approvalTokenGasFees : BigInt(0)),
      fromChain!.nativeCurrency.decimals,
    ),
    isError:
      isDepositGasFeesError || (needsApproval && isApprovalTokenGasFeesError),
    label: t('common.network-gas-fee', { network: fromChain!.name }),
    token: getNativeToken(fromChain!.id),
  })

  const balanceLoaded = nativeTokenBalanceLoaded || tokenBalanceLoaded

  const canDeposit =
    canSubmit &&
    !tunnelsThroughPartners(fromToken) &&
    receivingAddress !== undefined

  function renderFees() {
    if (!canDeposit) return null

    return (
      <FeesContainer>
        <EvmFeesSummary
          gas={getGas()}
          operationToken={fromToken}
          total={getTotalDeposit()}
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
          disabled={isRunningOperation}
          editable
          placeholder={t('tunnel-page.form.evm-custom-address-placeholder')}
          receivingText={t('tunnel-page.form.hemi-receiving-address')}
          tooltipText={t(
            'tunnel-page.form.hemi-custom-receiving-address-description',
            { symbol: fromToken.symbol },
          )}
        />
        {renderFees()}
        {walletIsConnected(status) &&
          address &&
          receivingAddress === address &&
          !addressError &&
          !isRunningOperation && (
            <EthFundingOptions
              balanceFetchStatus={nativeBalanceFetchStatus}
              balanceLoaded={
                nativeTokenBalanceLoaded &&
                walletNativeTokenBalance?.value !== undefined
              }
              chainId={fromToken.chainId}
              errorKey={errorKey}
              isMainnet={isMainnet}
              isNative={operatesNativeToken}
              isPlaceholderData={isNativeBalancePlaceholder}
            />
          )}
      </div>
    )
  }

  function renderTunnelProviderToggle() {
    if (!isMainnet) return null

    return (
      <TunnelProviderToggle
        fromNetworkId={fromNetworkId}
        providerType={providerType}
        toNetworkId={toNetworkId}
        toggleTunnelProviderType={toggleTunnelProviderType}
      />
    )
  }

  function renderSubmitButton() {
    if (providerType !== 'native') return null

    return (
      <SubmitEvmDeposit
        canDeposit={canDeposit}
        fromToken={fromToken}
        isAllowanceError={isAllowanceError}
        isAllowanceLoading={isAllowanceLoading}
        isRunningOperation={isRunningOperation}
        needsApproval={needsApproval}
        operationRunning={operationRunning}
        setIsPartnersDrawerOpen={setIsPartnersDrawerOpen}
        validationError={validationError ?? addressError}
      />
    )
  }

  return (
    <>
      <TunnelForm
        belowForm={renderBelowForm()}
        formContent={
          <FormContent
            errorKey={
              walletIsConnected(status) && balanceLoaded ? errorKey : undefined
            }
            isRunningOperation={isRunningOperation}
            provider={renderTunnelProviderToggle()}
            setMaxBalanceButton={
              <SetMaxEvmBalance
                disabled={isRunningOperation}
                gas={depositGasFees}
                onSetMaxBalance={maxBalance => updateFromInput(maxBalance)}
                token={fromToken}
              />
            }
            tokenApproval={
              operatesNativeToken ? null : (
                <ExtraApproval
                  checked={extendedErc20Approval}
                  disabled={isRunningOperation}
                  id="erc20-approval-toggle"
                  onCheckedChange={setExtendedErc20Approval}
                  operation="deposit"
                />
              )
            }
            tunnelState={{
              ...state,
              // patch these events to update the extendedErc20Approval state
              toggleInput() {
                // toToken becomes fromToken, so we must check that one
                if (isNativeToken(state.toToken)) {
                  setExtendedErc20Approval(false)
                }
                state.toggleInput()
              },
              updateFromNetwork(payload) {
                setExtendedErc20Approval(false)
                state.updateFromNetwork(payload)
              },
              updateFromToken(from) {
                if (isNativeToken(from)) {
                  setExtendedErc20Approval(false)
                }
                if (tunnelsThroughPartners(from)) {
                  setIsPartnersDrawerOpen(true)
                }
                state.updateFromToken(from)
              },
            }}
          />
        }
        onSubmit={canDeposit ? handleDeposit : undefined}
        submitButton={renderSubmitButton()}
      />
      {isPartnersDrawerOpen && (
        <CustomTunnelsThroughPartners
          fromToken={fromToken}
          onClose={() => setIsPartnersDrawerOpen(false)}
          operation="deposit"
          toToken={toToken}
        />
      )}
    </>
  )
}
