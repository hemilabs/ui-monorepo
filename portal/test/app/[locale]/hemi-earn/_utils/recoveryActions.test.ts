import { resolveRecoveryActions } from 'app/[locale]/hemi-earn/_utils/recoveryActions'
import { describe, expect, it } from 'vitest'

const deposit = {
  category: undefined,
  gate: { kind: 'allowed' } as const,
  isDeposit: true,
}

describe('resolveRecoveryActions', function () {
  it('offers both actions on an unblocked deposit', function () {
    expect(resolveRecoveryActions(deposit)).toStrictEqual({
      cancelOnly: false,
      retryBlocked: false,
    })
  })

  it('drops retry on slippage, whatever the gate says', function () {
    expect(
      resolveRecoveryActions({ ...deposit, category: 'slippage' }),
    ).toStrictEqual({ cancelOnly: true, retryBlocked: false })
  })

  it.each([
    'deposit-cap-exceeded',
    'deposits-paused',
    'deposits-unavailable',
    'restricted-location',
    'sanctioned-wallet',
    'vault-delisted',
    'vault-not-found',
  ] as const)('drops retry while %s blocks deposits', function (reason) {
    expect(
      resolveRecoveryActions({ ...deposit, gate: { kind: 'blocked', reason } }),
    ).toStrictEqual({ cancelOnly: true, retryBlocked: true })
  })

  // A transient read failure must not leave the irreversible cancel as the
  // only way out, but it still cannot let the deposit through.
  it('keeps retry on screen but disabled when the screening failed', function () {
    expect(
      resolveRecoveryActions({
        ...deposit,
        gate: { kind: 'blocked', reason: 'screening-unavailable' },
      }),
    ).toStrictEqual({ cancelOnly: false, retryBlocked: true })
  })

  it('keeps the recovery options visible while the cap read has failed', function () {
    expect(
      resolveRecoveryActions({
        ...deposit,
        gate: { kind: 'blocked', reason: 'deposit-cap-unavailable' },
      }),
    ).toStrictEqual({ cancelOnly: false, retryBlocked: true })
  })

  it('keeps retry on screen but disabled while the screening runs', function () {
    expect(
      resolveRecoveryActions({ ...deposit, gate: { kind: 'checking' } }),
    ).toStrictEqual({ cancelOnly: false, retryBlocked: true })
  })

  it('leaves a withdrawal alone, the deposit gate does not apply', function () {
    expect(
      resolveRecoveryActions({
        ...deposit,
        gate: { kind: 'blocked', reason: 'sanctioned-wallet' },
        isDeposit: false,
      }),
    ).toStrictEqual({ cancelOnly: false, retryBlocked: false })
  })

  it('keeps retry disabled but visible when vaults are unavailable', function () {
    expect(
      resolveRecoveryActions({
        ...deposit,
        gate: { kind: 'blocked', reason: 'vaults-unavailable' },
      }),
    ).toStrictEqual({ cancelOnly: false, retryBlocked: true })
  })
})
