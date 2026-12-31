import { describe, expect, it } from 'vitest'

import {
  resolveDepositGate,
  toDepositCapRead,
} from '../../../../../app/[locale]/hemi-earn/_utils/depositGate'

const nothingBlocks = {
  amount: undefined,
  depositCap: undefined,
  depositsPaused: false,
  isSanctioned: false,
  isScreening: false,
  restrictedLocation: false,
  screeningFailed: false,
  vault: { status: 'success', vault: { isListed: true } },
}

describe('toDepositCapRead', function () {
  it.each([
    [{ data: undefined, failureCount: 1, status: 'pending' }, 'error'],
    [{ data: BigInt(10), failureCount: 1, status: 'success' }, 'error'],
    [{ data: undefined, failureCount: 0, status: 'error' }, 'error'],
    [{ data: undefined, failureCount: 0, status: 'pending' }, 'pending'],
    [{ data: undefined, failureCount: 0, status: 'success' }, 'pending'],
  ] as const)('classifies a cap query as %s', function (query, expectedStatus) {
    expect(toDepositCapRead(query)).toStrictEqual({ status: expectedStatus })
  })

  it('uses the cap once a read succeeds', function () {
    expect(
      toDepositCapRead({
        data: BigInt(10),
        failureCount: 0,
        status: 'success',
      }),
    ).toStrictEqual({ data: BigInt(10), status: 'success' })
  })
})

describe('resolveDepositGate', function () {
  it('allows deposits when nothing blocks them', function () {
    expect(resolveDepositGate(nothingBlocks)).toStrictEqual({ kind: 'allowed' })
  })

  // The screening is in flight, so the action is blocked but no copy is shown
  // yet: a reason here would flash a block the visitor may not be under.
  it('blocks without a reason while the screening runs', function () {
    expect(
      resolveDepositGate({ ...nothingBlocks, isScreening: true }),
    ).toStrictEqual({
      kind: 'checking',
    })
  })

  it('blocks deposits when they are paused', function () {
    expect(
      resolveDepositGate({ ...nothingBlocks, depositsPaused: true }),
    ).toStrictEqual({
      kind: 'blocked',
      reason: 'deposits-paused',
    })
  })

  it('allows a deposit that fits the cap exactly', function () {
    expect(
      resolveDepositGate({
        ...nothingBlocks,
        amount: BigInt(10),
        depositCap: { data: BigInt(10), status: 'success' },
      }),
    ).toStrictEqual({ kind: 'allowed' })
  })

  it('blocks an amount above the cap', function () {
    expect(
      resolveDepositGate({
        ...nothingBlocks,
        amount: BigInt(11),
        depositCap: { data: BigInt(10), status: 'success' },
      }),
    ).toStrictEqual({
      kind: 'blocked',
      reason: 'deposit-cap-exceeded',
    })
  })

  it('blocks deposits when the cap is zero', function () {
    expect(
      resolveDepositGate({
        ...nothingBlocks,
        depositCap: { data: BigInt(0), status: 'success' },
      }),
    ).toStrictEqual({ kind: 'blocked', reason: 'deposits-unavailable' })
  })

  it('blocks without a reason while the cap loads', function () {
    expect(
      resolveDepositGate({
        ...nothingBlocks,
        depositCap: { status: 'pending' },
      }),
    ).toStrictEqual({
      kind: 'checking',
    })
  })

  it('blocks deposits when the cap read fails', function () {
    expect(
      resolveDepositGate({
        ...nothingBlocks,
        depositCap: { status: 'error' },
      }),
    ).toStrictEqual({
      kind: 'blocked',
      reason: 'deposit-cap-unavailable',
    })
  })

  it('blocks deposits into a delisted vault', function () {
    expect(
      resolveDepositGate({
        ...nothingBlocks,
        vault: { status: 'success', vault: { isListed: false } },
      }),
    ).toStrictEqual({
      kind: 'blocked',
      reason: 'vault-delisted',
    })
  })

  it('blocks a restricted location', function () {
    expect(
      resolveDepositGate({ ...nothingBlocks, restrictedLocation: true }),
    ).toStrictEqual({
      kind: 'blocked',
      reason: 'restricted-location',
    })
  })

  it('blocks a sanctioned wallet', function () {
    expect(
      resolveDepositGate({ ...nothingBlocks, isSanctioned: true }),
    ).toStrictEqual({
      kind: 'blocked',
      reason: 'sanctioned-wallet',
    })
  })

  it('blocks when the screening failed', function () {
    expect(
      resolveDepositGate({ ...nothingBlocks, screeningFailed: true }),
    ).toStrictEqual({
      kind: 'blocked',
      reason: 'screening-unavailable',
    })
  })

  // What is known synchronously is reported before anything that waits on the
  // network, so an already-paused or geo-blocked form does not render twice.
  // A restricted location outranks the delisting because it blocks every vault,
  // and naming the vault would invite trying another one.
  it.each([
    ['deposits-paused', { depositsPaused: true, restrictedLocation: true }],
    ['deposits-paused', { depositsPaused: true, vault: { status: 'error' } }],
    [
      'deposits-paused',
      { depositsPaused: true, vault: { status: 'success', vault: undefined } },
    ],
    ['restricted-location', { isScreening: true, restrictedLocation: true }],
    [
      'restricted-location',
      {
        restrictedLocation: true,
        vault: { status: 'success', vault: { isListed: false } },
      },
    ],
    [
      'restricted-location',
      { restrictedLocation: true, vault: { status: 'error' } },
    ],
    [
      'restricted-location',
      {
        restrictedLocation: true,
        vault: { status: 'success', vault: undefined },
      },
    ],
    ['sanctioned-wallet', { isSanctioned: true, screeningFailed: true }],
    [
      'vault-delisted',
      {
        isScreening: true,
        vault: { status: 'success', vault: { isListed: false } },
      },
    ],
    ['vaults-unavailable', { isScreening: true, vault: { status: 'error' } }],
    [
      'vault-not-found',
      { isScreening: true, vault: { status: 'success', vault: undefined } },
    ],
  ])('reports %s first', function (reason, overrides) {
    const gate = resolveDepositGate({ ...nothingBlocks, ...overrides })
    expect(gate.kind).toBe('blocked')
    expect(gate.kind === 'blocked' && gate.reason).toBe(reason)
  })

  it('holds the screening above the wallet verdict', function () {
    expect(
      resolveDepositGate({
        ...nothingBlocks,
        isSanctioned: true,
        isScreening: true,
      }),
    ).toStrictEqual({ kind: 'checking' })
  })

  it('checks while the vault list loads', function () {
    expect(
      resolveDepositGate({
        ...nothingBlocks,
        vault: { status: 'pending' },
      }),
    ).toStrictEqual({ kind: 'checking' })
  })

  it('blocks when the vault list fails', function () {
    expect(
      resolveDepositGate({
        ...nothingBlocks,
        vault: { status: 'error' },
      }),
    ).toStrictEqual({ kind: 'blocked', reason: 'vaults-unavailable' })
  })

  it('blocks when the deposit vault is missing', function () {
    expect(
      resolveDepositGate({
        ...nothingBlocks,
        vault: { status: 'success', vault: undefined },
      }),
    ).toStrictEqual({ kind: 'blocked', reason: 'vault-not-found' })
  })
})
