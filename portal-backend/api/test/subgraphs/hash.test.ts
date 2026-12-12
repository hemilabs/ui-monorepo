import type { NextFunction, Request, Response } from 'express'
import { describe, expect, it } from 'vitest'

import {
  validateBtcTransactionId,
  validateHashedWithdrawalHash,
} from '../../src/subgraphs/hash.ts'

type Result =
  | {
      body: { error: string }
      status: number
    }
  | {
      next: true
    }

function run(
  middleware: (req: Request, res: Response, next: NextFunction) => void,
  hash: string,
): Result {
  let result: Result | undefined

  const res = {
    status: (code: number) => ({
      json: (body: { error: string }) => (result = { body, status: code }),
    }),
  } as unknown as Response

  middleware(
    { params: { hash } } as unknown as Request,
    res,
    () => (result = { next: true }),
  )

  if (!result) {
    throw new Error('the middleware answered neither next() nor a response')
  }

  return result
}

describe('validateBtcTransactionId', function () {
  const hash = 'a'.repeat(64)

  it('lets a 64 character hexadecimal transaction id through', function () {
    expect(run(validateBtcTransactionId, hash)).toEqual({ next: true })
  })

  it('lets a mixed case transaction id through', function () {
    expect(
      run(validateBtcTransactionId, `${'aB'.repeat(16)}${'cD'.repeat(16)}`),
    ).toEqual({ next: true })
  })

  it('answers 400 for a malformed transaction id', function () {
    expect(run(validateBtcTransactionId, 'xyz')).toEqual({
      body: { error: 'hash must be a 64 character hexadecimal string' },
      status: 400,
    })
  })

  it('answers 400 for a transaction id with a 0x prefix', function () {
    expect(run(validateBtcTransactionId, `0x${hash}`)).toMatchObject({
      status: 400,
    })
  })

  it('answers 400 for a transaction id that is one character short', function () {
    expect(run(validateBtcTransactionId, hash.slice(1))).toMatchObject({
      status: 400,
    })
  })

  it('answers 400 for a transaction id with a non hexadecimal character', function () {
    expect(run(validateBtcTransactionId, `${hash.slice(1)}g`)).toMatchObject({
      status: 400,
    })
  })
})

describe('validateHashedWithdrawalHash', function () {
  const hash = `0x${'a'.repeat(64)}`

  it('lets a 0x prefixed 64 character hash through', function () {
    expect(run(validateHashedWithdrawalHash, hash)).toEqual({ next: true })
  })

  it('answers 400 for a hash without the 0x prefix', function () {
    expect(run(validateHashedWithdrawalHash, hash.slice(2))).toMatchObject({
      status: 400,
    })
  })

  it('answers 400 for a malformed hash', function () {
    expect(run(validateHashedWithdrawalHash, 'xyz')).toEqual({
      body: {
        error: 'hash must be 0x followed by 64 hexadecimal characters',
      },
      status: 400,
    })
  })

  it('answers 400 for a hash that is one character long', function () {
    expect(run(validateHashedWithdrawalHash, hash.slice(1))).toMatchObject({
      status: 400,
    })
  })
})
