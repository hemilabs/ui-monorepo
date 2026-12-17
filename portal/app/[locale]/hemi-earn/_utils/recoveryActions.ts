import { depositBlockReasons, type DepositGate } from './depositGate'

export const resolveRecoveryActions = function ({
  category,
  gate,
  isDeposit,
}: {
  category: string | undefined
  gate: DepositGate
  isDeposit: boolean
}) {
  const blockedPermanently =
    gate.kind === 'blocked' && !depositBlockReasons[gate.reason].retryable

  return {
    cancelOnly: category === 'slippage' || (isDeposit && blockedPermanently),
    retryBlocked: isDeposit && gate.kind !== 'allowed',
  }
}
