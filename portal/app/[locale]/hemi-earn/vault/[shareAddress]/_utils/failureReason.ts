const insufficientNativeFeeReason = 'insufficient balance for fee'

export const isInsufficientNativeFee = (reason: string | undefined) =>
  reason === insufficientNativeFeeReason
