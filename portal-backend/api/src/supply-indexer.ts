import { BadRequestError } from './errors.ts'
import { getPeriodDates, isPeriod } from './periods.ts'
import { type Cache } from './redis.ts'
import { UpstreamGraphQLError } from './subgraphs/errors.ts'
import {
  type GraphResponse,
  checkGraphQLErrors,
  requestHemiSupply,
} from './subgraphs/subgraph.ts'

type Correction = {
  amount: string
  from: string
}

export type SupplyIndexerOptions = {
  cache: Cache
  corrections: Correction[]
  merkleLocked: number
}

type SupplyRow = {
  baseOpBalances: string | null
  bnbBlock: number | null
  bnbInvestorAllocation: string | null
  bnbOpBalances: string | null
  bnbSafe: string | null
  burned: string | null
  date: string
  ethBlock: number | null
  ethInvestorAllocation: string | null
  ethOpBalances: string | null
  ethSafe: string | null
  hemiBlock: number | null
  hemiFoundationFinance: string | null
  hemiInvestorAllocation: string | null
  hemiSafe: string | null
  locked: string | null
  merkle: string | null
  opBalances: string | null
  totalSupply: string | null
}

const hemiOnBaseFrom = '2025-12-29'
const completeFilter = 'complete: { _eq: true }'
const legacyCompleteFilter = `
  _or: [
    { baseBlock: { _is_null: false } }
    { date: { _lt: "${hemiOnBaseFrom}" } }
  ]
  bnbBlock: { _is_null: false }
  ethBlock: { _is_null: false }
  hemiBlock: { _is_null: false }`

const fields = `
  baseOpBalances
  bnbBlock
  bnbInvestorAllocation
  bnbOpBalances
  bnbSafe
  burned
  date
  ethBlock
  ethInvestorAllocation
  ethOpBalances
  ethSafe
  hemiBlock
  hemiFoundationFinance
  hemiInvestorAllocation
  hemiSafe
  locked
  merkle
  opBalances
  totalSupply`

const toBigInt = (value: string | null) => (value ? BigInt(value) : 0n)

const fromUnit = function (value: string) {
  const negative = value.startsWith('-')
  const digits = (negative ? value.slice(1) : value).padStart(19, '0')
  return `${negative ? '-' : ''}${digits.slice(0, -18)}.${digits.slice(-18)}`
}

export function createSupplyIndexer({
  cache,
  corrections,
  merkleLocked,
}: SupplyIndexerOptions) {
  async function query<T>(
    graphQuery: string,
    variables?: Record<string, string>,
  ) {
    const response = await requestHemiSupply<GraphResponse<T>>({
      query: graphQuery,
      variables,
    })
    checkGraphQLErrors(response)
    return response.data
  }

  async function queryWithCompleteFallback<T>(
    graphQuery: string,
    legacyGraphQuery: string,
    variables?: Record<string, string>,
  ) {
    try {
      return await query<T>(graphQuery, variables)
    } catch (error) {
      if (
        !(error instanceof UpstreamGraphQLError) ||
        !error.message.startsWith('GraphQL Error:') ||
        !/(?:field ['"]complete['"] (?:not found|is not defined)|cannot query field ['"]complete['"])/i.test(
          error.message,
        )
      ) {
        throw error
      }
      console.warn(
        'HEMI supply indexer does not support complete; using legacy snapshot filters',
      )
      return query<T>(legacyGraphQuery, variables)
    }
  }

  const getCorrection = (date: string) =>
    corrections.findLast(({ from }) => from <= date)?.amount ?? '0'

  function toAmounts(row: SupplyRow, correction: string) {
    const nonCirculating =
      BigInt(correction) +
      toBigInt(row.baseOpBalances) +
      toBigInt(row.bnbInvestorAllocation) +
      toBigInt(row.bnbOpBalances) +
      toBigInt(row.bnbSafe) +
      toBigInt(row.burned) +
      toBigInt(row.ethInvestorAllocation) +
      toBigInt(row.ethOpBalances) +
      toBigInt(row.ethSafe) +
      toBigInt(row.hemiFoundationFinance) +
      toBigInt(row.hemiInvestorAllocation) +
      toBigInt(row.hemiSafe) +
      (toBigInt(row.merkle) * BigInt(merkleLocked)) / 100n +
      toBigInt(row.opBalances)
    const staked = toBigInt(row.locked)
    const totalSupply = toBigInt(row.totalSupply)
    return {
      circulating: totalSupply - staked - nonCirculating,
      nonCirculating,
      staked,
      totalSupply,
    }
  }

  async function getCirculatingSupply() {
    const data = await queryWithCompleteFallback<{
      DailySupplySnapshot: SupplyRow[]
    }>(
      `query GetLatestSupplySnapshots {
        DailySupplySnapshot(
          where: {
            ${completeFilter}
          }
          order_by: { date: desc }
          limit: 1
        ) {${fields}
        }
      }`,
      `query GetLatestSupplySnapshots {
        DailySupplySnapshot(
          where: {
            ${legacyCompleteFilter}
          }
          order_by: { date: desc }
          limit: 1
        ) {${fields}
        }
      }`,
    )
    const [row] = data.DailySupplySnapshot
    if (!row) {
      throw new UpstreamGraphQLError(
        'the supply indexer has not read every chain yet',
      )
    }
    return fromUnit(
      toAmounts(row, getCorrection(row.date)).circulating.toString(),
    )
  }

  async function getSupplyHistory(period: string) {
    if (!isPeriod(period)) {
      throw new BadRequestError(`${period} is not a supply history period`)
    }
    const { firstDate, lastDate } = getPeriodDates(period)
    const [data, prices] = await Promise.all([
      queryWithCompleteFallback<{ DailySupplySnapshot: SupplyRow[] }>(
        `query GetDailySupplySnapshots($firstDate: String!, $lastDate: String!) {
          DailySupplySnapshot(
            where: {
              ${completeFilter}
              date: { _gte: $firstDate, _lte: $lastDate }
            }
            order_by: { date: asc }
          ) {${fields}
          }
        }`,
        `query GetDailySupplySnapshots($firstDate: String!, $lastDate: String!) {
          DailySupplySnapshot(
            where: {
              ${legacyCompleteFilter}
              date: { _gte: $firstDate, _lte: $lastDate }
            }
            order_by: { date: asc }
          ) {${fields}
          }
        }`,
        { firstDate, lastDate },
      ),
      cache.getPriceHistory('HEMI').catch(function (error) {
        console.warn('Failed to read the HEMI prices:', error)
        return null
      }),
    ])
    return data.DailySupplySnapshot.map(function (row) {
      const amounts = toAmounts(row, getCorrection(row.date))
      return {
        circulating: amounts.circulating.toString(),
        date: row.date,
        nonCirculating: amounts.nonCirculating.toString(),
        priceUsd: prices?.[row.date] ?? null,
        staked: amounts.staked.toString(),
        totalSupply: amounts.totalSupply.toString(),
      }
    })
  }

  return { getCirculatingSupply, getSupplyHistory }
}
