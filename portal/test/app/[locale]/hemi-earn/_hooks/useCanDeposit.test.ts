import {
  useCanDeposit,
  useCanDepositForTransaction,
} from 'app/[locale]/hemi-earn/_hooks/useCanDeposit'
import { useDepositCap } from 'app/[locale]/hemi-earn/_hooks/useDepositCap'
import { useEarnVaults } from 'app/[locale]/hemi-earn/_hooks/useEarnVaults'
import { useIsSanctioned } from 'app/[locale]/hemi-earn/_hooks/useIsSanctioned'
import { isRestrictedLocation } from 'app/[locale]/hemi-earn/_utils/restrictedLocation'
import { featureFlags } from 'app/featureFlags'
import { type Address } from 'viem'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAccount } from 'wagmi'

import { baseTx } from '../_utils/fixtures'

vi.mock('app/featureFlags', () => ({
  featureFlags: { disableHemiEarnDeposits: false },
}))
vi.mock('app/[locale]/hemi-earn/_hooks/useEarnVaults', () => ({
  useEarnVaults: vi.fn(),
}))
vi.mock('app/[locale]/hemi-earn/_hooks/useDepositCap', () => ({
  useDepositCap: vi.fn(),
}))
vi.mock('app/[locale]/hemi-earn/_hooks/useIsSanctioned', () => ({
  useIsSanctioned: vi.fn(),
}))
vi.mock('app/[locale]/hemi-earn/_utils/restrictedLocation', () => ({
  isRestrictedLocation: vi.fn(),
}))
vi.mock('wagmi', () => ({ useAccount: vi.fn() }))

const asset = '0x1111111111111111111111111111111111111111' as Address
const otherAsset = '0x2222222222222222222222222222222222222222' as Address

const vaultFor = (address: Address, isListed: boolean) => ({
  assets: [{ address }],
  isListed,
})

const deposit = { ...baseTx, asset, kind: 'DEPOSIT' as const }
const redeem = { ...baseTx, asset, kind: 'REDEEM' as const }

const mockVaults = (data: unknown, isPending = false, isError = false) =>
  vi.mocked(useEarnVaults).mockReturnValue({ data, isError, isPending })

describe('useCanDepositForTransaction', function () {
  beforeEach(function () {
    featureFlags.disableHemiEarnDeposits = false
    vi.mocked(isRestrictedLocation).mockReturnValue(false)
    vi.mocked(useAccount).mockReturnValue({ address: undefined })
    vi.mocked(useIsSanctioned).mockReturnValue({ data: false, isError: false })
    vi.mocked(useDepositCap).mockReturnValue({
      data: BigInt(baseTx.amountIn),
      failureCount: 0,
      status: 'success',
    })
  })

  it('allows a deposit whose vault is listed', function () {
    mockVaults([vaultFor(asset, true)])

    expect(useCanDepositForTransaction(deposit)).toStrictEqual({
      kind: 'allowed',
    })
  })

  it('blocks a deposit whose vault is delisted', function () {
    mockVaults([vaultFor(asset, false)])

    expect(useCanDepositForTransaction(deposit)).toStrictEqual({
      kind: 'blocked',
      reason: 'vault-delisted',
    })
  })

  it('does not block a deposit while a cached cap is being refetched', function () {
    mockVaults([vaultFor(asset, true)])
    vi.mocked(useDepositCap).mockReturnValue({
      data: BigInt(baseTx.amountIn),
      failureCount: 0,
      isFetching: true,
      status: 'success',
    })

    expect(useCanDepositForTransaction(deposit)).toMatchObject({
      kind: 'allowed',
    })
  })

  it('blocks a remote retry whose amount now exceeds the cap', function () {
    mockVaults([vaultFor(asset, true)])
    vi.mocked(useDepositCap).mockReturnValue({
      data: BigInt(baseTx.amountIn) - BigInt(1),
      failureCount: 0,
      status: 'success',
    })

    expect(useCanDepositForTransaction(deposit)).toMatchObject({
      kind: 'blocked',
      reason: 'deposit-cap-exceeded',
    })
  })

  it('blocks retries while the cap read is unavailable', function () {
    mockVaults([vaultFor(asset, true)])
    vi.mocked(useDepositCap).mockReturnValue({
      data: BigInt(baseTx.amountIn),
      failureCount: 1,
      status: 'error',
    })

    expect(useCanDepositForTransaction(deposit)).toMatchObject({
      kind: 'blocked',
      reason: 'deposit-cap-unavailable',
    })
  })

  it.each([
    { data: undefined, failureCount: 1, status: 'pending' },
    { data: BigInt(baseTx.amountIn), failureCount: 1, status: 'success' },
  ] as const)(
    'keeps the gate blocked after a failed cap read',
    function (query) {
      mockVaults([vaultFor(asset, true)])
      vi.mocked(useDepositCap).mockReturnValue(query)

      expect(useCanDepositForTransaction(deposit)).toMatchObject({
        kind: 'blocked',
        reason: 'deposit-cap-unavailable',
      })
    },
  )

  it.each([
    ['the query failed', undefined, true, 'vaults-unavailable'],
    [
      'the list omits it',
      [vaultFor(otherAsset, true)],
      false,
      'vault-not-found',
    ],
  ])('blocks a deposit when %s', function (_name, vaults, isError, reason) {
    mockVaults(vaults, false, isError)

    expect(useCanDepositForTransaction(deposit)).toStrictEqual({
      kind: 'blocked',
      reason,
    })
  })

  it('blocks on a vault-list error even with cached vaults', function () {
    mockVaults([vaultFor(asset, true)], false, true)

    expect(useCanDepositForTransaction(deposit)).toStrictEqual({
      kind: 'blocked',
      reason: 'vaults-unavailable',
    })
  })

  it('uses the supplied vault without reading the list', function () {
    expect(
      useCanDeposit({
        asset,
        vault: { status: 'success', vault: vaultFor(asset, true) },
      }),
    ).toStrictEqual({ kind: 'allowed' })
    expect(useEarnVaults).not.toHaveBeenCalled()
  })

  it('still reports the pause when the vault is unresolved', function () {
    featureFlags.disableHemiEarnDeposits = true
    mockVaults(undefined)

    expect(useCanDepositForTransaction(deposit)).toStrictEqual({
      kind: 'blocked',
      reason: 'deposits-paused',
    })
  })

  it('leaves a redeem alone when its vault is unresolved', function () {
    mockVaults(undefined)
    vi.mocked(useDepositCap).mockReturnValue({
      data: undefined,
      failureCount: 0,
      status: 'pending',
    })

    expect(useCanDepositForTransaction(redeem)).toStrictEqual({
      kind: 'allowed',
    })
  })

  it('ignores a deposit pause for a redeem', function () {
    featureFlags.disableHemiEarnDeposits = true
    mockVaults(undefined, true)

    expect(useCanDepositForTransaction(redeem)).toStrictEqual({
      kind: 'allowed',
    })
  })

  it.each([
    ['holds a deposit', deposit, true],
    ['does not hold a redeem', redeem, false],
  ])('%s while the vaults load', function (_name, transaction, isPending) {
    mockVaults(undefined, true)
    const gate = useCanDepositForTransaction(transaction)
    expect(gate.kind).toBe(isPending ? 'checking' : 'allowed')
  })
})
