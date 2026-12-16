export const depositBlockReasons = {
  'deposit-cap-exceeded': {
    blocksForm: false,
    marksAmount: true,
    messageKey: 'hemi-earn.deposit-cap-exceeded',
    noteKey: 'remote-failed.deposit-cap-exceeded',
    retryable: false,
  },
  'deposit-cap-unavailable': {
    blocksForm: false,
    marksAmount: false,
    messageKey: 'hemi-earn.deposit-cap-unavailable',
    noteKey: 'remote-failed.deposit-cap-unavailable',
    retryable: true,
  },
  'deposits-paused': {
    blocksForm: true,
    marksAmount: false,
    messageKey: 'hemi-earn.deposits-paused',
    noteKey: 'remote-failed.deposits-paused',
    retryable: false,
  },
  'deposits-unavailable': {
    blocksForm: false,
    marksAmount: false,
    messageKey: 'hemi-earn.deposits-unavailable',
    noteKey: 'remote-failed.deposits-unavailable',
    retryable: false,
  },
  'restricted-location': {
    blocksForm: true,
    marksAmount: false,
    messageKey: 'hemi-earn.restricted-location',
    noteKey: 'remote-failed.restricted-location',
    retryable: false,
  },
  'sanctioned-wallet': {
    blocksForm: true,
    marksAmount: false,
    messageKey: 'hemi-earn.sanctioned-wallet',
    noteKey: 'remote-failed.sanctioned-wallet',
    retryable: false,
  },
  'screening-unavailable': {
    blocksForm: true,
    marksAmount: false,
    messageKey: 'common.unexpected-error',
    noteKey: undefined,
    retryable: true,
  },
  'vault-delisted': {
    blocksForm: true,
    marksAmount: false,
    messageKey: 'hemi-earn.vault-delisted',
    noteKey: 'remote-failed.vault-delisted',
    retryable: false,
  },
} as const satisfies Record<
  string,
  {
    blocksForm: boolean
    marksAmount: boolean
    messageKey: string
    noteKey: string | undefined
    retryable: boolean
  }
>

export type DepositBlockReason = keyof typeof depositBlockReasons

type DepositCapRead =
  | { status: 'error' }
  | { status: 'pending' }
  | { data: bigint; status: 'success' }

export const toDepositCapRead = function ({
  data,
  failureCount,
  status,
}: {
  data: bigint | undefined
  failureCount: number
  status: 'error' | 'pending' | 'success'
}): DepositCapRead {
  if (failureCount > 0 || status === 'error') return { status: 'error' }
  if (status === 'pending' || data === undefined) return { status: 'pending' }
  return { data, status: 'success' }
}

const blocked = (reason: DepositBlockReason) => ({
  canDeposit: false,
  isChecking: false,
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
    return { canDeposit: false, isChecking: true, reason: undefined }
  }
  if (depositCap.data === BigInt(0)) {
    return blocked('deposits-unavailable')
  }
  if (amount !== undefined && amount > depositCap.data) {
    return blocked('deposit-cap-exceeded')
  }
  return undefined
}

export const resolveDepositGate = function ({
  amount,
  depositCap,
  depositsPaused,
  isListed,
  isSanctioned,
  isScreening,
  restrictedLocation,
  screeningFailed,
}: {
  amount: bigint | undefined
  depositCap: DepositCapRead | undefined
  depositsPaused: boolean
  isListed: boolean
  isSanctioned: boolean
  isScreening: boolean
  restrictedLocation: boolean
  screeningFailed: boolean
}) {
  if (depositsPaused) {
    return blocked('deposits-paused')
  }
  if (restrictedLocation) {
    return blocked('restricted-location')
  }
  if (!isListed) {
    return blocked('vault-delisted')
  }
  if (isScreening) {
    return { canDeposit: false, isChecking: true, reason: undefined }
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
  return { canDeposit: true, isChecking: false, reason: undefined }
}
