import {
  claimDeposit,
  claimRedeem,
  recoverDeposit,
  recoverRedeem,
} from '@vetro-protocol/hemi-earn/actions'
import { AddTokenToWallet } from 'components/addTokenToWallet'
import { Button } from 'components/button'
import { SubmitWhenConnected } from 'components/submitWhenConnected'
import { WarningBox } from 'components/warningBox'
import { type SubmitEvent, type ReactNode } from 'react'
import { type EvmToken } from 'types/token'
import { useTranslations } from 'use-intl'
import { isAddressEqual } from 'viem'

import { useEarnVaults } from '../../../_hooks/useEarnVaults'
import { useSettle } from '../../../_hooks/useSettle'
import { pickSettleBannerKey } from '../../../_utils/settleUi'
import {
  needsManualClaim,
  needsRecover,
} from '../../../_utils/transactionPredicates'
import { findVaultByAsset } from '../../../_utils/vaults'
import {
  type EarnAsset,
  type EarnTransaction,
  type EarnVault,
} from '../../../types'
import { TransferIncompleteBanner } from '../../transferIncomplete'

import { useTxDrawerQueryString } from './useTxDrawerQueryString'

// Shared settle button for every claim/recover CTA; full-width in drawers, compact in the table cell.
const SettleForm = ({
  disabled,
  fullWidth,
  label,
  onSubmit,
}: {
  disabled: boolean
  fullWidth: boolean
  label: ReactNode
  onSubmit: (e: SubmitEvent) => void
}) => (
  <form
    className={fullWidth ? 'flex w-full [&>button]:w-full' : 'flex'}
    onSubmit={onSubmit}
  >
    <SubmitWhenConnected
      submitButton={
        <Button disabled={disabled} size="small">
          {label}
        </Button>
      }
      submitButtonSize="small"
    />
  </form>
)

type SettleOperation = 'CLAIM' | 'RECOVER'

// (kind, operation) matrix so the Router action and its label stay in lockstep across call sites.
const settleConfig = {
  DEPOSIT: {
    CLAIM: { action: claimDeposit, label: 'claim-share-tokens' },
    RECOVER: { action: recoverDeposit, label: 'recover-funds' },
  },
  REDEEM: {
    CLAIM: { action: claimRedeem, label: 'claim-funds' },
    RECOVER: { action: recoverRedeem, label: 'recover-shares' },
  },
} as const

type SettleCtaProps = {
  asset: EarnAsset
  fullWidth?: boolean
  operation: SettleOperation
  // In the table the drawer isn't open yet, so sign opens it to watch the settlement mine; skipped in the drawer.
  redirectOnSign?: boolean
  transaction: EarnTransaction
  vault: EarnVault
}

// Claim/recover CTA covering both kinds/operations. Delivered-token inversion lives here:
// deposit claim / redeem recover deliver shares; the other two deliver the asset.
export const SettleCta = function ({
  asset,
  fullWidth = true,
  operation,
  redirectOnSign,
  transaction,
  vault,
}: SettleCtaProps) {
  const t = useTranslations('hemi-earn.transactions')
  const tCommon = useTranslations('common')
  const [, setTxDrawerQueryString] = useTxDrawerQueryString()

  const { action, label } = settleConfig[transaction.kind][operation]
  const deliversShares =
    (transaction.kind === 'DEPOSIT') === (operation === 'CLAIM')

  const { isPending, mutate } = useSettle({
    action,
    deliveredTokenAddress: deliversShares ? vault.shareAddress : asset.address,
    kind: operation,
    on: redirectOnSign
      ? emitter =>
          emitter.on('user-signed-tx', () =>
            setTxDrawerQueryString(transaction.requestTxHash),
          )
      : undefined,
    transaction,
  })

  const { settlement } = transaction
  const own = settlement?.kind === operation ? settlement : undefined
  const pending = isPending || (!!own && !own.failed)
  const failed = own?.failed ?? false

  const onSubmit = function (e: SubmitEvent) {
    e.preventDefault()
    if (pending) return
    mutate()
  }

  return (
    <SettleForm
      disabled={pending}
      fullWidth={fullWidth}
      label={
        pending
          ? t(operation === 'CLAIM' ? 'claiming' : 'recovering')
          : failed
            ? tCommon('try-again')
            : t(label)
      }
      onSubmit={onSubmit}
    />
  )
}

// Table-row variant: resolves the vault/asset and renders the compact Claim/Recover CTA (retry stays a View→drawer flow).
export const SettleRowCta = function ({
  fallback,
  transaction,
}: {
  // Shown when the vault/asset can't resolve (still loading or delisted) — keeps the View affordance.
  fallback?: ReactNode
  transaction: EarnTransaction
}) {
  const { data: vaults = [] } = useEarnVaults()
  const vault = findVaultByAsset(vaults, transaction.asset)
  const asset = vault?.assets.find(a =>
    isAddressEqual(a.address, transaction.asset),
  )

  if (!vault || !asset) {
    return fallback ?? null
  }
  if (needsManualClaim(transaction)) {
    return (
      <SettleCta
        asset={asset}
        fullWidth={false}
        operation="CLAIM"
        redirectOnSign
        transaction={transaction}
        vault={vault}
      />
    )
  }
  if (needsRecover(transaction)) {
    return (
      <SettleCta
        asset={asset}
        fullWidth={false}
        operation="RECOVER"
        redirectOnSign
        transaction={transaction}
        vault={vault}
      />
    )
  }
  return null
}

// Explains the manual Claim/Recover CTA (self-gates via pickSettleBannerKey).
// Own translation namespace so it's reusable across drawers under different roots.
export const SettleBanner = function ({
  transaction,
}: {
  transaction: EarnTransaction | undefined
}) {
  const t = useTranslations('hemi-earn.transactions.banner')
  const key = pickSettleBannerKey(transaction)
  if (!key || !transaction) return null
  if (key === 'recover-funds' || key === 'recover-shares') {
    return (
      <TransferIncompleteBanner
        heading={t(`${key}.heading`)}
        requestTxHash={transaction.requestTxHash}
      />
    )
  }
  // Padding matches the drawer's 24px gutter (16px on mobile).
  return (
    <div className="px-4 py-6 md:px-6">
      <WarningBox
        heading={t(`${key}.heading`)}
        subheading={t(`${key}.subheading`)}
      />
    </div>
  )
}

// "Add to wallet" CTA offered once FINALIZED, when the delivered token has landed.
export const AddTokenToWalletCta = function ({ token }: { token: EvmToken }) {
  const tCommon = useTranslations('common')
  return (
    <AddTokenToWallet
      labels={{
        error: tCommon('add-token-to-wallet-error'),
        idle: tCommon('add-token-to-wallet-idle'),
        pending: tCommon('add-token-to-wallet-pending'),
        success: tCommon('add-token-to-wallet-success'),
      }}
      token={token}
    />
  )
}
