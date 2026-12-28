import { type EarnVault } from '../types'

export const depositBlockReasons = {
  'deposit-cap-exceeded': {
    blocksForm: false,
    marksAmount: true,
    messageKey: 'hemi-earn.deposit-cap-exceeded',
    noteKey: 'remote-failed.deposit-cap-exceeded',
    retryable: false,
    view: 'message',
  },
  'deposit-cap-unavailable': {
    blocksForm: false,
    marksAmount: false,
    messageKey: 'hemi-earn.deposit-cap-unavailable',
    noteKey: 'remote-failed.deposit-cap-unavailable',
    retryable: true,
    view: 'message',
  },
  'deposits-paused': {
    blocksForm: true,
    marksAmount: false,
    messageKey: 'hemi-earn.deposits-paused',
    noteKey: 'remote-failed.deposits-paused',
    retryable: false,
    view: 'message',
  },
  'deposits-unavailable': {
    blocksForm: false,
    marksAmount: false,
    messageKey: 'hemi-earn.deposits-unavailable',
    noteKey: 'remote-failed.deposits-unavailable',
    retryable: false,
    view: 'message',
  },
  'restricted-location': {
    blocksForm: true,
    bodyKey: 'hemi-earn.blocked.restricted-location.body',
    headingKey: 'hemi-earn.blocked.restricted-location.heading',
    marksAmount: false,
    messageKey: 'hemi-earn.restricted-location',
    noteKey: 'remote-failed.restricted-location',
    retryable: false,
    view: 'support',
  },
  'sanctioned-wallet': {
    blocksForm: true,
    bodyKey: 'hemi-earn.blocked.sanctioned-wallet.body',
    headingKey: 'hemi-earn.blocked.sanctioned-wallet.heading',
    marksAmount: false,
    messageKey: 'hemi-earn.sanctioned-wallet',
    noteKey: 'remote-failed.sanctioned-wallet',
    retryable: false,
    view: 'support',
  },
  'screening-unavailable': {
    blocksForm: true,
    marksAmount: false,
    messageKey: 'common.unexpected-error',
    noteKey: undefined,
    retryable: true,
    view: 'retry-screening',
  },
  'vault-delisted': {
    blocksForm: true,
    marksAmount: false,
    messageKey: 'hemi-earn.vault-delisted',
    noteKey: 'remote-failed.vault-delisted',
    retryable: false,
    view: 'message',
  },
  'vault-not-found': {
    blocksForm: true,
    marksAmount: false,
    messageKey: 'hemi-earn.vault-not-found',
    noteKey: 'remote-failed.vault-not-found',
    retryable: false,
    view: 'message',
  },
  'vaults-unavailable': {
    blocksForm: true,
    marksAmount: false,
    messageKey: 'common.unexpected-error',
    noteKey: undefined,
    retryable: true,
    view: 'message',
  },
} as const satisfies Record<
  string,
  {
    blocksForm: boolean
    marksAmount: boolean
    messageKey: string
    noteKey: string | undefined
    retryable: boolean
  } & (
    | { view: 'message' | 'retry-screening' }
    | { bodyKey: string; headingKey: string; view: 'support' }
  )
>

export type DepositBlockReason = keyof typeof depositBlockReasons

type DepositCapRead =
  | { status: 'error' }
  | { status: 'pending' }
  | { data: bigint; status: 'success' }

export type VaultRead =
  | { status: 'error' }
  | { status: 'pending' }
  | { status: 'success'; vault: EarnVault | undefined }

export const toDepositCapRead = function ({
  data,
  failureCount,
  status,
}: {
  data: bigint | undefined
  failureCount: number
  status: 'error' | 'pending' | 'success'
}) {
  if (failureCount > 0 || status === 'error')
    return { status: 'error' } satisfies DepositCapRead
  if (status === 'pending' || data === undefined)
    return { status: 'pending' } satisfies DepositCapRead
  return { data, status: 'success' } satisfies DepositCapRead
}

export type DepositGate =
  | { kind: 'allowed' }
  | { kind: 'blocked'; reason: DepositBlockReason }
  | { kind: 'checking' }

const blocked = (reason: DepositBlockReason) => ({
  kind: 'blocked' as const,
  reason,
})

const resolveDepositCapGate = function ({
  amount,
  depositCap,
}: {
  amount: bigint | undefined
  depositCap: DepositCapRead | undefined
}) {
  if (depositCap === undefined) {
    return undefined
  }
  if (depositCap.status === 'error') {
    return blocked('deposit-cap-unavailable')
  }
  if (depositCap.status === 'pending') {
    return { kind: 'checking' } as const
  }
  if (depositCap.data === BigInt(0)) {
    return blocked('deposits-unavailable')
  }
  if (amount !== undefined && amount > depositCap.data) {
    return blocked('deposit-cap-exceeded')
  }
  return undefined
}

const resolveVaultGate = function (vault: VaultRead | undefined) {
  if (vault === undefined) return undefined
  if (vault.status === 'pending') {
    return { kind: 'checking' } as const
  }
  if (vault.status === 'error') {
    return blocked('vaults-unavailable')
  }
  if (vault.vault === undefined) {
    return blocked('vault-not-found')
  }
  if (!vault.vault.isListed) {
    return blocked('vault-delisted')
  }
  return undefined
}

export const resolveDepositGate = function ({
  amount,
  depositCap,
  depositsPaused,
  isSanctioned,
  isScreening,
  restrictedLocation,
  screeningFailed,
  vault,
}: {
  amount: bigint | undefined
  depositCap: DepositCapRead | undefined
  depositsPaused: boolean
  isSanctioned: boolean
  isScreening: boolean
  restrictedLocation: boolean
  screeningFailed: boolean
  vault: VaultRead | undefined
}) {
  if (depositsPaused) {
    return blocked('deposits-paused')
  }
  if (restrictedLocation) {
    return blocked('restricted-location')
  }
  const vaultGate = resolveVaultGate(vault)
  if (vaultGate) return vaultGate
  if (isScreening) {
    return { kind: 'checking' } as const
  }
  if (isSanctioned) {
    return blocked('sanctioned-wallet')
  }
  if (screeningFailed) {
    return blocked('screening-unavailable')
  }
  const capGate = resolveDepositCapGate({
    amount,
    depositCap,
  })
  if (capGate) {
    return capGate
  }
  return { kind: 'allowed' } as const
}
