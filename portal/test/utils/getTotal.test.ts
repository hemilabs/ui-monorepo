import { getTotal } from 'utils/getTotal'
import { parseEther } from 'viem'
import { describe, expect, it, vi } from 'vitest'

vi.mock('utils/chainClients', () => ({
  getPublicClient: vi.fn(),
}))

const ether = { decimals: 18 }

describe('getTotal', function () {
  it('adds the fees to the input', function () {
    expect(
      getTotal({ fees: parseEther('0.5'), fromInput: '1', fromToken: ether }),
    ).toBe('1.5')
  })

  it('returns the input when there are no fees', function () {
    expect(getTotal({ fromInput: '2.25', fromToken: ether })).toBe('2.25')
  })

  it('adds up amounts of 1,000 tokens or more', function () {
    expect(
      getTotal({
        fees: parseEther('0.5'),
        fromInput: '1000',
        fromToken: ether,
      }),
    ).toBe('1000.5')
  })

  it('truncates the input to the token decimals', function () {
    expect(
      getTotal({ fromInput: '1.1234567', fromToken: { decimals: 6 } }),
    ).toBe('1.123456')
  })
})
