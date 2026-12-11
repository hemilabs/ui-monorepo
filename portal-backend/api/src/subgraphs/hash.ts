import type { NextFunction, Request, Response } from 'express'

// A Bitcoin transaction id: 64 hexadecimal characters, without a 0x prefix.
const btcTransactionIdRegExp = /^[0-9a-fA-F]{64}$/

// A hash of a withdrawal on Hemi: 0x followed by 64 hexadecimal characters.
const hashedWithdrawalHashRegExp = /^0x[0-9a-fA-F]{64}$/

const validateHash = (
  regExp: RegExp,
  errorMessage: string,
): ((req: Request, res: Response, next: NextFunction) => void) =>
  function (req: Request, res: Response, next: NextFunction) {
    // A malformed hash would reach the subgraph, which answers with a GraphQL error,
    // so the API used to answer 502 for a request the caller got wrong (#2927).
    if (!regExp.test(req.params.hash as string)) {
      res.status(400).json({ error: errorMessage })
      return
    }
    next()
  }

export const validateBtcTransactionId = validateHash(
  btcTransactionIdRegExp,
  'hash must be a 64 character hexadecimal string',
)

export const validateHashedWithdrawalHash = validateHash(
  hashedWithdrawalHashRegExp,
  'hash must be 0x followed by 64 hexadecimal characters',
)
