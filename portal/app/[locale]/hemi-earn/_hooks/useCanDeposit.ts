import { featureFlags } from 'app/featureFlags'
import { type Address } from 'viem'
import { useAccount } from 'wagmi'

import {
  resolveDepositGate,
  toDepositCapRead,
  type VaultRead,
} from '../_utils/depositGate'
import { isRestrictedLocation } from '../_utils/restrictedLocation'
import { findVaultByAsset } from '../_utils/vaults'
import { type EarnTransaction, type EarnVault } from '../types'

import { useDepositCap } from './useDepositCap'
import { useEarnVaults } from './useEarnVaults'
import { useIsSanctioned } from './useIsSanctioned'

export const useCanDeposit = function ({
  amount,
  asset,
  vault,
}: {
  amount?: bigint
  asset?: Address
  vault: VaultRead | undefined
}) {
  const { address } = useAccount()
  const { data: isSanctioned, isError } = useIsSanctioned()
  const depositCapQuery = useDepositCap(asset)
  return resolveDepositGate({
    amount,
    depositCap:
      asset === undefined ? undefined : toDepositCapRead(depositCapQuery),
    depositsPaused: featureFlags.disableHemiEarnDeposits,
    isSanctioned: !!isSanctioned,
    isScreening: !!address && isSanctioned === undefined && !isError,
    restrictedLocation: isRestrictedLocation(),
    screeningFailed: isError,
    vault,
  })
}

const toVaultRead = function ({
  asset,
  data,
  isError,
}: {
  asset: Address
  data: EarnVault[] | undefined
  isError: boolean
}) {
  if (isError) return { status: 'error' } as const
  if (data === undefined) return { status: 'pending' } as const
  return { status: 'success', vault: findVaultByAsset(data, asset) } as const
}

export const useCanDepositForTransaction = function (
  transaction: EarnTransaction | undefined,
) {
  const { data, isError } = useEarnVaults()
  const isDeposit = transaction?.kind === 'DEPOSIT'
  const depositGate = useCanDeposit({
    amount: isDeposit && transaction ? BigInt(transaction.amountIn) : undefined,
    asset: isDeposit ? transaction?.asset : undefined,
    vault: isDeposit
      ? toVaultRead({ asset: transaction.asset, data, isError })
      : undefined,
  })
  return isDeposit ? depositGate : ({ kind: 'allowed' } as const)
}
