/* eslint-disable camelcase */
import { toCamelCase } from 'utils/toCamelCase'
import { describe, expect, it } from 'vitest'

describe('utils/toCamelCase', function () {
  it('should convert snake_case keys to camelCase', function () {
    expect(
      toCamelCase({ block_height: 10, confirmed: true, scriptpubkey_asm: 'x' }),
    ).toEqual({ blockHeight: 10, confirmed: true, scriptpubkeyAsm: 'x' })
  })

  it('should convert the keys of nested objects', function () {
    expect(
      toCamelCase({ status: { block_time: 123, confirmed: true } }),
    ).toEqual({ status: { blockTime: 123, confirmed: true } })
  })

  it('should convert the keys of objects inside arrays', function () {
    expect(
      toCamelCase({
        vin: [{ is_coinbase: false, prevout: { scriptpubkey_address: 'a' } }],
        vout: [{ scriptpubkey_type: 'op_return' }],
      }),
    ).toEqual({
      vin: [{ isCoinbase: false, prevout: { scriptpubkeyAddress: 'a' } }],
      vout: [{ scriptpubkeyType: 'op_return' }],
    })
  })

  it('should convert the keys of objects in a top-level array', function () {
    expect(toCamelCase([{ block_hash: 'ff' }])).toEqual([{ blockHash: 'ff' }])
  })

  it('should convert keys that contain numbers', function () {
    expect(
      toCamelCase({
        block_2: 1,
        fee_rate_10: 5,
        output_1_value: 4,
        p2tr_key_path: 3,
        v0_p2wpkh: 2,
      }),
    ).toEqual({
      block2: 1,
      feeRate10: 5,
      output1Value: 4,
      p2trKeyPath: 3,
      v0P2wpkh: 2,
    })
  })

  it('should keep number and bigint values', function () {
    expect(
      toCamelCase({
        amounts: [1n, 2.5, 0],
        sat_amount: 10n,
        tx: { fee_rate: 1.25, tx_vsize: 141n },
      }),
    ).toEqual({
      amounts: [1n, 2.5, 0],
      satAmount: 10n,
      tx: { feeRate: 1.25, txVsize: 141n },
    })
  })

  it('should not change values', function () {
    expect(
      toCamelCase({ fee: null, txid: 'ab_cd', witness: ['aa_bb'] }),
    ).toEqual({ fee: null, txid: 'ab_cd', witness: ['aa_bb'] })
  })

  it('should return primitives as they are', function () {
    expect(toCamelCase('block_time')).toBe('block_time')
    expect(toCamelCase(5)).toBe(5)
    expect(toCamelCase(null)).toBeNull()
  })
})
