import { useNativeBalance } from '@hemilabs/react-hooks/useNativeBalance'
import { hemiEarnRouterAddress } from '@vetro-protocol/hemi-earn'
import { SetMaxEvmBalance } from 'components/setMaxBalance'
import { TokenInput } from 'components/tokenInput'
import { TokenInputBalance } from 'components/tokenInput/balance'
import { TokenInputError } from 'components/tokenInput/error'
import { WarningBox } from 'components/warningBox'
import { useTokenBalance } from 'hooks/useBalance'
import { useId } from 'react'
import { type EvmToken } from 'types/token'
import { useTranslations } from 'use-intl'
import { getExtraApprovalAmount } from 'utils/approval'
import { getNativeToken } from 'utils/nativeToken'
import { parseTokenUnits } from 'utils/token'
import { validateSubmit } from 'utils/validateSubmit'
import { walletIsConnected } from 'utils/wallet'
import { useAccount as useEvmAccount } from 'wagmi'

import { RenderEarnFiatBalance } from '../../../_components/earnFiatBalance'
import { useCanDeposit } from '../../../_hooks/useCanDeposit'
import { useIsCooldownEligible } from '../../../_hooks/useIsCooldownEligible'
import {
  depositBlockReasons,
  type DepositBlockReason,
  type DepositGate,
} from '../../../_utils/depositGate'
import { percentToBps } from '../../../_utils/slippage'
import { useVaultForm } from '../_context/vaultFormContext'
import { useIsDepositing } from '../_hooks/useDeposit'
import { useDepositPreview } from '../_hooks/useDepositPreview'
import { useDrawerQueryString } from '../_hooks/useDrawerQueryString'
import { useSlippage } from '../_hooks/useSlippage'
import { useVetroFee } from '../_hooks/useVetroFee'
import {
  computeIsLoading,
  resolveErrorKey,
  resolveInsufficientNativeFeeError,
  resolvePreviewIssue,
  resolveValidationError,
} from '../_utils/formState'

import { AdvancedSettings } from './advancedSettings'
import { AssetSelector } from './assetSelector'
import { DepositBlocked } from './depositBlocked'
import { VaultFormLayout } from './form'
import { OperationBelowForm } from './operationBelowForm'
import { SubmitDeposit } from './submitDeposit'
import { VaultFormContent } from './vaultFormContent'

const shouldShowBlockedDeposit = (reason: DepositBlockReason) =>
  depositBlockReasons[reason].blocksForm

const isAmountInvalid = (gate: DepositGate) =>
  gate.kind === 'blocked' && depositBlockReasons[gate.reason].marksAmount

type Props = {
  onSwitchToWithdraw: VoidFunction
}

export const Deposit = function ({ onSwitchToWithdraw }: Props) {
  const t = useTranslations()

  const {
    approveExtraAmount,
    input,
    selectedAsset,
    updateDepositOperation,
    updateInput,
    vault,
  } = useVaultForm()

  const { address, status } = useEvmAccount()
  const errorId = useId()

  const amount = parseTokenUnits(input, selectedAsset.token)
  const depositGate = useCanDeposit({
    amount,
    asset: selectedAsset.address,
    vault: { status: 'success', vault },
  })
  const gateMessage =
    depositGate.kind === 'blocked'
      ? t(depositBlockReasons[depositGate.reason].messageKey)
      : undefined
  const slippage = useSlippage('deposit')
  const slippageBps = percentToBps(slippage)
  const extraApprovalAmount = getExtraApprovalAmount(amount, approveExtraAmount)

  const { data: walletTokenBalance, isSuccess: tokenBalanceLoaded } =
    useTokenBalance(selectedAsset.token.chainId, selectedAsset.address)

  const {
    canSubmit: validInput,
    error: validationError,
    errorKey,
  } = validateSubmit({
    amountInput: input,
    balance: walletTokenBalance,
    operation: 'deposit',
    t,
    token: selectedAsset.token,
  })

  // Fail-safe: assume the cooldown applies while eligibility loads/errors, so we don't imply an instant withdraw.
  const { data: isCooldownEligible = true } = useIsCooldownEligible({
    account: address,
    stakingVault: vault.stakingVault,
  })

  const {
    bridgingFee,
    canDeposit,
    depositGasFees,
    ethereumFee,
    hemiGasFee,
    isAllowanceError,
    isAllowanceLoading,
    isFeesError,
    isPreviewError,
    isPreviewLoading,
    layerZeroFee,
    needsApproval,
    quote,
    shares,
    totalFees,
  } = useDepositPreview({
    account: address,
    amount,
    approvalAmount: extraApprovalAmount ?? amount,
    asset: selectedAsset.address,
    shareAddress: vault.shareAddress,
    slippageBps,
    spender: hemiEarnRouterAddress,
    token: selectedAsset.token,
    validInput,
  })

  const { data: vetroFee, isError: isVetroFeeError } = useVetroFee({
    asset: selectedAsset.address,
    operation: 'deposit',
    shareAddress: vault.shareAddress,
  })

  const nativeToken = getNativeToken(selectedAsset.token.chainId) as EvmToken
  const { data: nativeTokenBalance, isLoading: isNativeBalancePending } =
    useNativeBalance(selectedAsset.token.chainId)
  const nativeFeeError = resolveInsufficientNativeFeeError({
    message: t('common.insufficient-balance', {
      symbol: nativeToken.symbol,
    }),
    nativeBalance: nativeTokenBalance?.value,
    nativeFee: quote?.nativeFee,
  })

  const { setDrawerQueryString } = useDrawerQueryString()
  const isRunningOperation = useIsDepositing(vault.shareAddress)

  const handleDeposit = function () {
    if (
      depositGate.kind !== 'allowed' ||
      !canDeposit ||
      !quote ||
      nativeFeeError ||
      isRunningOperation
    ) {
      return
    }
    // Nothing clears a finished operation, so a fresh review has to start from a clean one.
    updateDepositOperation(undefined)
    setDrawerQueryString('depositing')
  }

  const hasQuote = !!quote

  const previewIssue = resolvePreviewIssue({
    hasShares: !!shares,
    isPreviewError,
    isPreviewLoading,
    peggedAmount: quote?.peggedAmount,
    validInput,
  })
  const effectiveValidationError = resolveValidationError({
    nativeFeeError,
    previewIssueMessage: previewIssue
      ? t(`hemi-earn.vault.form.${previewIssue}`)
      : undefined,
    validationError,
  })
  const displayedErrorKey = resolveErrorKey(
    walletIsConnected(status),
    tokenBalanceLoaded,
    errorKey,
  )
  const isSubmitLoading =
    computeIsLoading({
      balanceLoaded: tokenBalanceLoaded,
      isAllowanceLoading,
      isNativeBalancePending,
      isPreviewLoading,
      validInput,
    }) || depositGate.kind === 'checking'

  if (
    depositGate.kind === 'blocked' &&
    shouldShowBlockedDeposit(depositGate.reason)
  ) {
    return (
      <VaultFormLayout
        formContent={
          <VaultFormContent
            activeTab="deposit"
            onSwitchTab={onSwitchToWithdraw}
          >
            <DepositBlocked reason={depositGate.reason} />
          </VaultFormContent>
        }
      />
    )
  }

  return (
    <VaultFormLayout
      aboveSubmit={<WarningBox subheading={t('hemi-earn.risk-warning')} />}
      belowForm={
        canDeposit && (
          <OperationBelowForm
            account={address}
            bridgingFee={bridgingFee}
            ethereumFee={ethereumFee}
            hemiGasFee={hemiGasFee}
            isCooldownEligible={isCooldownEligible}
            isFeesError={isFeesError}
            nativeToken={nativeToken}
            stakingVault={vault.stakingVault}
            topRow={{
              amount: shares,
              label: t('hemi-earn.vault.form.you-will-receive'),
              token: vault.shareToken,
            }}
            totalFees={totalFees}
            vetroFee={{
              isError: isVetroFeeError,
              label: t('hemi-earn.vault.form.vetro-deposit-fee'),
              percentage: vetroFee,
            }}
          />
        )
      }
      formContent={
        <VaultFormContent activeTab="deposit" onSwitchTab={onSwitchToWithdraw}>
          <TokenInput
            bottomRight={
              <TokenInputBalance
                maxButton={
                  <SetMaxEvmBalance
                    disabled={isRunningOperation}
                    gas={depositGasFees + layerZeroFee}
                    onSetMaxBalance={updateInput}
                    token={selectedAsset.token}
                  />
                }
                token={selectedAsset.token}
              />
            }
            disabled={isRunningOperation}
            errorId={errorId}
            errorKey={displayedErrorKey}
            fiatBalanceComponent={RenderEarnFiatBalance}
            footer={
              <div className="mt-2 text-sm">
                <TokenInputError id={errorId} message={gateMessage} />
              </div>
            }
            headerAction={
              <AdvancedSettings
                disabled={isRunningOperation}
                operation="deposit"
              />
            }
            isInvalid={isAmountInvalid(depositGate)}
            label={t('common.deposit')}
            onChange={updateInput}
            token={selectedAsset.token}
            tokenSelector={
              <AssetSelector disabled={isRunningOperation} vault={vault} />
            }
            value={input}
          />
        </VaultFormContent>
      }
      onSubmit={handleDeposit}
      submitButton={
        <SubmitDeposit
          canDeposit={depositGate.kind === 'allowed' && canDeposit && hasQuote}
          isAllowanceError={isAllowanceError}
          isLoading={isSubmitLoading}
          isRunningOperation={isRunningOperation}
          needsApproval={needsApproval}
          validationError={effectiveValidationError}
        />
      }
    />
  )
}
