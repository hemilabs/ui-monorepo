const insufficientNativeFeeReason = 'insufficient balance for fee'

export const isInsufficientNativeFee = (reason: string | undefined) =>
  reason === insufficientNativeFeeReason

export const isRemoteMaxDepositExceeded = (reason: string | undefined) =>
  reason === 'amount exceeds remote max deposit'
