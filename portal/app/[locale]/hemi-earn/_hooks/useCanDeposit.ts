import { featureFlags } from 'app/featureFlags'
import { type Address } from 'viem'
import { useAccount } from 'wagmi'

import { resolveDepositGate, toDepositCapRead } from '../_utils/depositGate'
import { isRestrictedLocation } from '../_utils/restrictedLocation'
import { findVaultByAsset } from '../_utils/vaults'
import { type EarnTransaction, type EarnVault } from '../types'

import { useDepositCap } from './useDepositCap'
import { useEarnVaults } from './useEarnVaults'
import { useIsSanctioned } from './useIsSanctioned'

// Pass undefined only where no vault applies (the page-wide paused banner);
export const useCanDeposit = function ({
  amount,
  asset,
  vault,
}: {
  amount?: bigint
  asset?: Address
  vault: EarnVault | undefined
}) {
  const { address } = useAccount()
  const { data: isSanctioned, isError } = useIsSanctioned()
  const depositCapQuery = useDepositCap(asset)

  return resolveDepositGate({
    amount,
    depositCap:
      asset === undefined ? undefined : toDepositCapRead(depositCapQuery),
    depositsPaused: featureFlags.disableHemiEarnDeposits,
    isListed: vault?.isListed ?? true,
    isSanctioned: !!isSanctioned,
    isScreening: !!address && isSanctioned === undefined && !isError,
    restrictedLocation: isRestrictedLocation(),
    screeningFailed: isError,
  })
}

// Until the vault list loads, a deposit's vault can't be checked, so isPending
// tells callers to hold any deposit action instead of assuming it is listed.
export const useCanDepositForTransaction = function (
  transaction: EarnTransaction | undefined,
) {
  const { data: vaults = [], isPending: areVaultsPending } = useEarnVaults()
  const isDeposit = transaction?.kind === 'DEPOSIT'
  const vault = transaction
    ? findVaultByAsset(vaults, transaction.asset)
    : undefined
  const depositGate = useCanDeposit({
    amount: isDeposit && transaction ? BigInt(transaction.amountIn) : undefined,
    asset: isDeposit ? transaction?.asset : undefined,
    vault,
  })
  return {
    ...depositGate,
    canDeposit: depositGate.canDeposit && !(isDeposit && vault === undefined),
    isPending: isDeposit && areVaultsPending,
  }
}
