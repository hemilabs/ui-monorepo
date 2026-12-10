import { TEST_PRIVATE_KEY } from '@hemilabs/anvil-fork-setup/utils'
import { installMockWallet } from '@hemilabs/mock-wallet'
import { expect, type Route, test as base } from '@playwright/test'
import { hemi } from 'hemi-viem'
import { type StakingPositionApiResult } from 'utils/subgraph'
import { privateKeyToAccount } from 'viem/accounts'
import { revert, snapshot } from 'viem/actions'

import { restrictedLocationMetaName } from '../../utils/restrictions'
import { createAnvilTestClient, walletTransport } from '../anvil'

export const portalApiUrl = 'http://localhost:5555'

export const vetroApiUrl = 'http://localhost:5556'

const getPortalApiStubs = (stakingPositions: StakingPositionApiResult[]) => [
  {
    json: { locksCount: 0, totalStaked: '0', walletsStaking: 0 },
    pattern: /^\/hemi-stake$/,
  },
  { json: { prices: {} }, pattern: /^\/prices$/ },
  {
    json: { number: 0 },
    pattern: /^\/subgraphs\/\d+\/(deposits|withdrawals)\/meta$/,
  },
  { json: { deposits: [] }, pattern: /^\/subgraphs\/\d+\/deposits\/0x\w+$/ },
  {
    json: { positions: stakingPositions },
    pattern: /^\/subgraphs\/43111\/locks\/0x\w+$/,
  },
  {
    json: { withdrawals: [] },
    pattern: /^\/subgraphs\/\d+\/withdrawals\/0x\w+\/(btc|evm)$/,
  },
  { json: { tvl: 0 }, pattern: /^\/tvl$/ },
]

const vetroApiStubs = [
  { json: { costBasis: {} }, pattern: /^\/hemi-earn\/cost-basis\/0x\w+$/ },
  { json: { requests: [] }, pattern: /^\/hemi-earn\/requests\/0x\w+$/ },
  { json: { termsVersion: '1' }, pattern: /^\/hemi-earn\/terms$/ },
  {
    json: { acceptedVersion: '1' },
    pattern: /^\/hemi-earn\/terms\/acceptance\/0x\w+$/,
  },
  { json: {}, pattern: /^\/variable-stake\/apy$/ },
  {
    json: [],
    pattern:
      /^\/variable-stake\/(apy-history|total-deposits-history)\/0x\w+\/(1w|1m|3m|1y)$/,
  },
  {
    json: { items: [], total: '0' },
    pattern: /^\/variable-stake\/composition\/0x\w+$/,
  },
]

type Fixtures = {
  stakingPositions: StakingPositionApiResult[]
}

export const test = base.extend<Fixtures>({
  async page({ baseURL, page, stakingPositions }, use) {
    await installMockWallet({
      account: privateKeyToAccount(TEST_PRIVATE_KEY),
      chain: hemi,
      page,
      transports: { [hemi.id]: walletTransport },
    })

    if (!baseURL) {
      throw new Error('E2E tests require a base URL')
    }
    const portalOrigin = new URL(baseURL).origin
    // Fulfilled documents need permission to reach the local Anvil fork.
    await page.context().grantPermissions(['local-network-access'], {
      origin: portalOrigin,
    })
    await page.route(
      url => url.origin === portalOrigin,
      async function (route) {
        if (route.request().resourceType() !== 'document') {
          return route.fallback()
        }

        const response = await route.fetch()
        const html = await response.text()
        const meta = new RegExp(
          `<meta name="${restrictedLocationMetaName}" content="(?:true|false)"\\s*/?>`,
          'g',
        )
        expect(html.match(meta)).toHaveLength(1)
        const body = html.replace(
          meta,
          `<meta name="${restrictedLocationMetaName}" content="false">`,
        )
        return route.fulfill({ body, response })
      },
    )

    const unstubbedApiCalls: string[] = []
    const routeStubs = (
      apiUrl: string,
      stubs: { json: unknown; pattern: RegExp }[],
    ) =>
      page.route(`${apiUrl}/**`, function (route: Route) {
        const { origin, pathname } = new URL(route.request().url())
        const stub = stubs.find(({ pattern }) => pattern.test(pathname))
        if (stub) {
          return route.fulfill({ json: stub.json })
        }
        unstubbedApiCalls.push(`${origin}${pathname}`)
        return route.fulfill({ status: 404 })
      })
    await Promise.all([
      routeStubs(portalApiUrl, getPortalApiStubs(stakingPositions)),
      routeStubs(vetroApiUrl, vetroApiStubs),
    ])

    // The fork is shared by every test, so each one starts from the funded
    // baseline. Otherwise an allowance from one test would skip the next
    // test's approval step.
    const testClient = createAnvilTestClient()
    const snapshotId = await snapshot(testClient)
    await use(page)
    await page.close()
    await revert(testClient, { id: snapshotId })

    expect(unstubbedApiCalls).toEqual([])
  },
  // eslint-disable-next-line no-empty-pattern
  async stakingPositions({}, use) {
    await use([])
  },
})
