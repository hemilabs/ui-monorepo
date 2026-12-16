import { useCanDepositForTransaction } from 'app/[locale]/hemi-earn/_hooks/useCanDeposit'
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

const mockVaults = (data: unknown, isPending = false) =>
  vi.mocked(useEarnVaults).mockReturnValue({ data, isPending })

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
      canDeposit: true,
      isChecking: false,
      isPending: false,
      reason: undefined,
    })
  })

  it('blocks a deposit whose vault is delisted', function () {
    mockVaults([vaultFor(asset, false)])

    expect(useCanDepositForTransaction(deposit)).toStrictEqual({
      canDeposit: false,
      isChecking: false,
      isPending: false,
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
      canDeposit: true,
      isChecking: false,
    })
  })

  it('holds a deposit while its cap is pending', function () {
    mockVaults([vaultFor(asset, true)])
    vi.mocked(useDepositCap).mockReturnValue({
      data: undefined,
      failureCount: 0,
      status: 'pending',
    })

    expect(useCanDepositForTransaction(deposit)).toMatchObject({
      canDeposit: false,
      isChecking: true,
      isPending: true,
      reason: undefined,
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
      canDeposit: false,
      reason: 'deposit-cap-exceeded',
    })
  })

  it('blocks retries with an unexpected error when the cap read failed', function () {
    mockVaults([vaultFor(asset, true)])
    vi.mocked(useDepositCap).mockReturnValue({
      data: BigInt(baseTx.amountIn),
      failureCount: 1,
      status: 'error',
    })

    expect(useCanDepositForTransaction(deposit)).toMatchObject({
      canDeposit: false,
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
        canDeposit: false,
        isChecking: false,
        reason: 'deposit-cap-unavailable',
      })
    },
  )

  // A failed query and a list without the vault are the same thing here:
  // neither can say whether the vault still takes deposits.
  it.each([
    ['the query failed', undefined],
    ['the list omits it', [vaultFor(otherAsset, true)]],
  ])('blocks a deposit when %s', function (_name, vaults) {
    mockVaults(vaults)

    expect(useCanDepositForTransaction(deposit)).toStrictEqual({
      canDeposit: false,
      isChecking: false,
      isPending: false,
      reason: undefined,
    })
  })

  it('still reports the pause when the vault is unresolved', function () {
    featureFlags.disableHemiEarnDeposits = true
    mockVaults(undefined)

    expect(useCanDepositForTransaction(deposit)).toStrictEqual({
      canDeposit: false,
      isChecking: false,
      isPending: false,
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
      canDeposit: true,
      isChecking: false,
      isPending: false,
      reason: undefined,
    })
  })

  it.each([
    ['holds a deposit', deposit, true],
    ['does not hold a redeem', redeem, false],
  ])('%s while the vaults load', function (_name, transaction, isPending) {
    mockVaults(undefined, true)

    expect(useCanDepositForTransaction(transaction).isPending).toBe(isPending)
  })
})
