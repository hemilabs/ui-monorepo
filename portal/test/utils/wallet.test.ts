import { walletIsConnected } from 'utils/wallet'
import { describe, expect, it } from 'vitest'

describe('walletIsConnected', function () {
  it('is true when connected', function () {
    expect(walletIsConnected('connected')).toBe(true)
  })

  it('is true while reconnecting', function () {
    expect(walletIsConnected('reconnecting')).toBe(true)
  })

  it('is false while connecting', function () {
    expect(walletIsConnected('connecting')).toBe(false)
  })

  it('is false when disconnected', function () {
    expect(walletIsConnected('disconnected')).toBe(false)
  })
})
