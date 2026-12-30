// Use this to compare portal-backend/api with api
// This temporal script should be removed once the portal-backend migration to CF is completed.
// It is intended for local usage, to compare the endpoints again prod, as a sort of E2E if all secrets are correctly set
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { config } from '../src/config.ts'

type Check = {
  expectedChange?: { localStatus: number; reason: string }
  ignoredKeys?: string[]
  needs?: string
  path: string
  tolerance?: number
}

type Outcome = 'close' | 'expected' | 'fail' | 'match' | 'needs-env'

type Result = { detail: string; outcome: Outcome }

type ApiResponse = { body: unknown; contentType: string; status: number }

type Comparison = {
  diffs: string[]
  ignoredKeys: string[]
  near: string[]
  tolerance: number
}

const apiDir = new URL('..', import.meta.url).pathname
const localUrl = process.env.LOCAL_URL ?? 'http://localhost:8791'
const prodUrl = process.env.PROD_URL ?? 'https://portal-api.hemi.xyz'
const explorerUrl = 'https://explorer.hemi.xyz/api/v2'
const fallbackAddress = '0x0000000000000000000000000000000000000001'
const l2StandardBridge = '0x4200000000000000000000000000000000000010'
const veHemiAddress = '0x371d3718D5b7F75EAb050FAe6Da7DF3092031c89'

const alwaysIgnoredKeys = ['time', 'timestamp']
const blockHeaderKeys = [
  'bits',
  'blockHash',
  'merkleRoot',
  'nonce',
  'previousBlockHash',
  'version',
]
const defaultTolerance = 0.01
const marks: Record<Outcome, string> = {
  'close': '✓',
  'expected': '✓',
  'fail': '✗',
  'match': '✓',
  'needs-env': '–',
}
const maxDiffsShown = 3
const subgraphKey = 'SUBGRAPH_API_KEY'
const supplyVars = 'SUBGRAPH_HEMI_SUPPLY_API_URL/KEY'

const symbols = config.coinMarketCapIds.map(pair => pair.split(':')[0])

function parseBody(text: string) {
  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

async function request(url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) })
  return {
    body: parseBody(await res.text()),
    contentType: res.headers.get('content-type') ?? '',
    status: res.status,
  } satisfies ApiResponse
}

async function getProdJson<T>(path: string) {
  const { body, status } = await request(`${prodUrl}${path}`)
  if (status !== 200) {
    throw new Error(`${prodUrl}${path} answered ${status}`)
  }
  return body as T
}

async function getExplorerItems<T>(path: string) {
  const { body } = await request(`${explorerUrl}${path}`)
  return (body as { items?: T[] }).items ?? []
}

async function findTunnelAddress() {
  if (process.env.COMPARE_ADDRESS) {
    return process.env.COMPARE_ADDRESS
  }
  const txs = await getExplorerItems<{ from: { hash: string } }>(
    `/addresses/${l2StandardBridge}/transactions`,
  )
  const candidates = [...new Set(txs.map(tx => tx.from.hash))].slice(0, 10)
  const responses = await Promise.all(
    candidates.map(candidate =>
      request(`${prodUrl}/subgraphs/43111/withdrawals/${candidate}/evm`),
    ),
  )
  const index = responses.findIndex(
    ({ body }) => (body as { withdrawals?: unknown[] }).withdrawals?.length,
  )
  return candidates[Math.max(index, 0)] ?? fallbackAddress
}

async function findLocksAddress() {
  if (process.env.COMPARE_LOCKS_ADDRESS) {
    return process.env.COMPARE_LOCKS_ADDRESS
  }
  const holders = await getExplorerItems<{ address: { hash: string } }>(
    `/tokens/${veHemiAddress}/holders`,
  )
  return holders[0]?.address.hash ?? fallbackAddress
}

async function getHistoryEntry(symbol: string) {
  const history = await getProdJson<{ date: string; priceUsd: string }[]>(
    `/price-history/${symbol}/1y`,
  )
  return {
    key: `daily-prices:${symbol}`,
    value: JSON.stringify(
      Object.fromEntries(history.map(({ date, priceUsd }) => [date, priceUsd])),
    ),
  }
}

async function seedLocalKv() {
  const [{ prices, time }, historyEntries] = await Promise.all([
    getProdJson<{ prices: Record<string, string>; time?: string }>('/prices'),
    Promise.all(symbols.map(getHistoryEntry)),
  ])
  const entries = [
    ...Object.entries(prices).map(([symbol, price]) => ({
      // eslint-disable-next-line camelcase
      expiration_ttl: 60 * 60,
      key: `price:${symbol}`,
      value: price,
    })),
    ...(time ? [{ key: 'time', value: String(Date.parse(time)) }] : []),
    ...historyEntries,
  ]
  const file = join(mkdtempSync(join(tmpdir(), 'api-seed-')), 'kv.json')
  writeFileSync(file, JSON.stringify(entries))
  execFileSync(
    'npx',
    [
      'wrangler',
      'kv',
      'bulk',
      'put',
      '--local',
      '--preview',
      'false',
      '--binding',
      'CACHE_KV',
      file,
    ],
    { cwd: apiDir, stdio: 'ignore' },
  )
  console.log(`Seeded ${entries.length} KV keys from ${prodUrl}\n`)
}

function toNumber(value: unknown) {
  if (typeof value === 'number') {
    return value
  }
  if (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value)) {
    return Number(value)
  }
  return null
}

const describeValue = (value: unknown) =>
  JSON.stringify(value)?.slice(0, 60) ?? String(value)

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)

function compareNumbers(
  comparison: Comparison,
  { local, path, prod }: { local: number; path: string; prod: number },
) {
  const scale = Math.max(Math.abs(local), Math.abs(prod))
  if (Math.abs(local - prod) / scale <= comparison.tolerance) {
    comparison.near.push(path)
  } else {
    comparison.diffs.push(`${path}: local ${local}, prod ${prod}`)
  }
}

function compareArrays(
  comparison: Comparison,
  { local, path, prod }: { local: unknown[]; path: string; prod: unknown[] },
) {
  if (local.length !== prod.length) {
    comparison.diffs.push(
      `${path}: length local ${local.length}, prod ${prod.length}`,
    )
  }
  local.slice(0, prod.length).forEach(function (item, i) {
    // eslint-disable-next-line no-use-before-define
    compareValues(comparison, {
      local: item,
      path: `${path}[${i}]`,
      prod: prod[i],
    })
  })
}

function compareObjects(
  comparison: Comparison,
  {
    local,
    path,
    prod,
  }: {
    local: Record<string, unknown>
    path: string
    prod: Record<string, unknown>
  },
) {
  const keys = [...new Set([...Object.keys(local), ...Object.keys(prod)])]
  keys
    .filter(key => !comparison.ignoredKeys.includes(key))
    .forEach(function (key) {
      const childPath = `${path}.${key}`
      if (!(key in local)) {
        comparison.diffs.push(`${childPath}: missing in local`)
      } else if (!(key in prod)) {
        comparison.diffs.push(`${childPath}: missing in prod`)
      } else {
        // eslint-disable-next-line no-use-before-define
        compareValues(comparison, {
          local: local[key],
          path: childPath,
          prod: prod[key],
        })
      }
    })
}

function compareValues(
  comparison: Comparison,
  { local, path, prod }: { local: unknown; path: string; prod: unknown },
) {
  const localNumber = toNumber(local)
  const prodNumber = toNumber(prod)
  if (local === prod) {
    return
  }
  if (localNumber !== null && prodNumber !== null) {
    compareNumbers(comparison, { local: localNumber, path, prod: prodNumber })
  } else if (Array.isArray(local) && Array.isArray(prod)) {
    compareArrays(comparison, { local, path, prod })
  } else if (isPlainObject(local) && isPlainObject(prod)) {
    compareObjects(comparison, { local, path, prod })
  } else {
    comparison.diffs.push(
      `${path}: local ${describeValue(local)}, prod ${describeValue(prod)}`,
    )
  }
}

const mainType = (contentType: string) => contentType.split(';')[0].trim()

function compareBodies(
  check: Check,
  { local, prod }: { local: ApiResponse; prod: ApiResponse },
) {
  const comparison: Comparison = {
    diffs: [],
    ignoredKeys: alwaysIgnoredKeys.concat(check.ignoredKeys ?? []),
    near: [],
    tolerance: check.tolerance ?? defaultTolerance,
  }
  compareValues(comparison, { local: local.body, path: '$', prod: prod.body })
  const { diffs, near } = comparison
  if (diffs.length) {
    const more =
      diffs.length > maxDiffsShown
        ? ` (+${diffs.length - maxDiffsShown} more)`
        : ''
    return {
      detail: diffs.slice(0, maxDiffsShown).join('; ') + more,
      outcome: 'fail',
    } satisfies Result
  }
  if (near.length) {
    return {
      detail: `${near.length} values within tolerance`,
      outcome: 'close',
    } satisfies Result
  }
  return { detail: `status ${local.status}`, outcome: 'match' } satisfies Result
}

function compareResponses(
  check: Check,
  { local, prod }: { local: ApiResponse; prod: ApiResponse },
) {
  if (check.expectedChange) {
    const { localStatus, reason } = check.expectedChange
    return (
      local.status === localStatus
        ? {
            detail: `${reason} (prod ${prod.status}, local ${local.status})`,
            outcome: 'expected',
          }
        : {
            detail: `expected local ${localStatus}, got ${local.status}: ${describeValue(local.body)}`,
            outcome: 'fail',
          }
    ) satisfies Result
  }
  if (check.needs && local.status >= 500) {
    return {
      detail: `needs ${check.needs}: ${describeValue(local.body)}`,
      outcome: 'needs-env',
    } satisfies Result
  }
  if (local.status !== prod.status) {
    return {
      detail: `status local ${local.status}, prod ${prod.status}: ${describeValue(local.body)}`,
      outcome: 'fail',
    } satisfies Result
  }
  if (mainType(local.contentType) !== mainType(prod.contentType)) {
    return {
      detail: `content type local ${local.contentType}, prod ${prod.contentType}`,
      outcome: 'fail',
    } satisfies Result
  }
  return compareBodies(check, { local, prod })
}

async function runCheck(check: Check) {
  try {
    const [local, prod] = await Promise.all([
      request(`${localUrl}${check.path}`),
      request(`${prodUrl}${check.path}`),
    ])
    return compareResponses(check, { local, prod })
  } catch (error) {
    return {
      detail: `request failed: ${error}`,
      outcome: 'fail',
    } satisfies Result
  }
}

const buildChecks = ({
  btcTxId,
  hashedWithdrawal,
  locksAddress,
  tunnelAddress,
}: {
  btcTxId: string
  hashedWithdrawal: string
  locksAddress: string
  tunnelAddress: string
}) =>
  [
    { ignoredKeys: blockHeaderKeys, path: '/btc-vaults/43111' },
    { ignoredKeys: blockHeaderKeys, path: '/btc-vaults/743111' },
    { needs: supplyVars, path: '/circulating' },
    { needs: subgraphKey, path: '/hemi-stake' },
    { path: '/hemi-stake/rewards/1w' },
    { path: '/hemi-stake/rewards/1y' },
    { path: '/net-stats' },
    { path: '/prices' },
    { path: '/price-history/HEMI/1w' },
    { path: '/price-history/BTC/1m' },
    { needs: supplyVars, path: '/supply-history/1w' },
    { path: '/tvl', tolerance: 0.05 },
    { needs: subgraphKey, path: '/subgraphs/1/deposits/meta' },
    { needs: subgraphKey, path: '/subgraphs/43111/withdrawals/meta' },
    { needs: subgraphKey, path: `/subgraphs/1/deposits/${tunnelAddress}` },
    {
      needs: subgraphKey,
      path: `/subgraphs/43111/withdrawals/${tunnelAddress}/evm`,
    },
    {
      needs: subgraphKey,
      path: `/subgraphs/43111/withdrawals/${tunnelAddress}/btc`,
    },
    { needs: subgraphKey, path: `/subgraphs/43111/deposits/${btcTxId}/btc` },
    {
      needs: subgraphKey,
      path: `/subgraphs/1/hashedWithdrawals/${hashedWithdrawal}`,
    },
    { needs: subgraphKey, path: '/subgraphs/43111/staked' },
    { needs: subgraphKey, path: `/subgraphs/43111/locks/${locksAddress}` },
    { path: '/unknown' },
    { path: '/hemi-stake/rewards/2w' },
    { path: '/supply-history/2w' },
    { path: `/subgraphs/1/deposits/${tunnelAddress}?limit=a` },
    { path: '/subgraphs/43111/deposits/meta' },
    { path: `/subgraphs/43111/withdrawals/${tunnelAddress}/sol` },
    {
      expectedChange: { localStatus: 404, reason: 'unknown symbol is 404' },
      path: '/price-history/ETH/1w',
    },
    {
      expectedChange: { localStatus: 400, reason: 'malformed chain id is 400' },
      path: '/btc-vaults/x',
    },
    {
      expectedChange: { localStatus: 400, reason: 'malformed chain id is 400' },
      path: `/subgraphs/x/deposits/${tunnelAddress}`,
    },
    {
      expectedChange: { localStatus: 400, reason: 'malformed address is 400' },
      path: '/subgraphs/1/deposits/0x1234',
    },
    {
      expectedChange: { localStatus: 404, reason: 'strict routing' },
      path: '/tvl/',
    },
    {
      expectedChange: { localStatus: 404, reason: 'strict routing' },
      path: '/TVL',
    },
  ] satisfies Check[]

async function assertLocalIsThisApi() {
  const { status } = await request(`${localUrl}/hemi-stake/rewards/2w`)
  if (status !== 400) {
    throw new Error(
      `${localUrl} does not look like this API (it answered ${status}, not 400, to /hemi-stake/rewards/2w). Is another server on that port? Set LOCAL_URL.`,
    )
  }
}

const escapeCell = (text: string) => text.replace(/\|/g, '\\|')

function writeReport({
  checks,
  locksAddress,
  results,
  seeded,
  summary,
  tunnelAddress,
}: {
  checks: Check[]
  locksAddress: string
  results: Result[]
  seeded: boolean
  summary: string
  tunnelAddress: string
}) {
  const startedAt = new Date().toISOString()
  const rows = results.map(
    ({ detail, outcome }, i) =>
      `| ${marks[outcome]} | ${outcome} | \`${checks[i].path}\` | ${escapeCell(detail)} |`,
  )
  const report = [
    `# Compare with the production API: ${startedAt}`,
    '',
    `- Local: \`${localUrl}\``,
    `- Production: \`${prodUrl}\``,
    `- Local KV seeded from production: ${seeded ? 'yes' : 'no'}`,
    `- Tunnel address: \`${tunnelAddress}\``,
    `- Locks address: \`${locksAddress}\``,
    `- Result: ${summary}`,
    '',
    '| | Result | Endpoint | Detail |',
    '| --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n')
  const dir = join(apiDir, 'compare-results')
  mkdirSync(dir, { recursive: true })
  const file = join(dir, `${startedAt.replace(/[:.]/g, '-')}.md`)
  writeFileSync(file, report)
  return file
}

async function main() {
  await assertLocalIsThisApi()
  const seeded = process.argv.includes('--seed')
  if (seeded) {
    await seedLocalKv()
  }
  const [tunnelAddress, locksAddress] = await Promise.all([
    findTunnelAddress(),
    findLocksAddress(),
  ])
  const checks = buildChecks({
    btcTxId: process.env.COMPARE_BTC_TX_ID ?? '0'.repeat(64),
    hashedWithdrawal:
      process.env.COMPARE_HASHED_WITHDRAWAL ?? `0x${'0'.repeat(64)}`,
    locksAddress,
    tunnelAddress,
  })
  console.log(`Comparing ${localUrl} with ${prodUrl}`)
  console.log(
    `Tunnel address: ${tunnelAddress}, locks address: ${locksAddress}\n`,
  )
  const results = await Promise.all(checks.map(runCheck))
  results.forEach(function ({ detail, outcome }, i) {
    console.log(
      `${marks[outcome]} ${outcome.padEnd(9)}  ${checks[i].path}\n             ${detail}`,
    )
  })
  const counts = results.reduce<Record<string, number>>(function (
    acc,
    { outcome },
  ) {
    acc[outcome] = (acc[outcome] ?? 0) + 1
    return acc
  }, {})
  const summary = Object.entries(counts)
    .map(([outcome, count]) => `${outcome}: ${count}`)
    .join(', ')
  console.log(`\n${summary}`)
  const file = writeReport({
    checks,
    locksAddress,
    results,
    seeded,
    summary,
    tunnelAddress,
  })
  console.log(`Report: ${file}`)
  if (counts.fail) {
    process.exitCode = 1
  }
}

main().catch(function (error) {
  console.error(error.message)
  process.exitCode = 1
})
