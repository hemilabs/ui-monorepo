import { startAnvilFork } from '@hemilabs/anvil-fork-setup'
import { TEST_ADDRESS } from '@hemilabs/anvil-fork-setup/utils'
import { hemiEarnRouterAddress } from '@vetro-protocol/hemi-earn'
import { hemi } from 'hemi-viem'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
  createTestClient,
  encodeAbiParameters,
  http,
  keccak256,
  parseAbi,
  parseEther,
  publicActions,
  toHex,
  walletActions,
} from 'viem'
import { mainnet } from 'viem/chains'

import { hemiBtcRemoteProd } from '../scripts/hemi-earn/constants'

import { anvilPort, ethereumAnvilPort } from './anvil'
import { hemiBtcAddress, svetBtcAddress } from './hemiEarn'
import { fundedHemiBalance, hemiTokenAddress } from './hemiToken'

const routerSetupAbi = parseAbi([
  'function owner() view returns (address)',
  'function updateAssetData(address asset, address share, address remoteAsset, address remoteShare, bool enabled)',
])

const getBalanceSlot = (account: `0x${string}`) =>
  keccak256(
    encodeAbiParameters(
      [{ type: 'address' }, { type: 'uint256' }],
      [account, BigInt(0)],
    ),
  )

export default async function globalSetup() {
  const hemiFork = await startAnvilFork({
    chainId: hemi.id,
    forkUrl: process.env.HEMI_FORK_URL ?? hemi.rpcUrls.default.http[0],
    port: anvilPort,
  })
  let ethereumFork: Awaited<ReturnType<typeof startAnvilFork>> | undefined
  const stop = async function () {
    await Promise.all([hemiFork.stop(), ethereumFork?.stop()])
  }
  try {
    ethereumFork = await startAnvilFork({
      chainId: mainnet.id,
      forkUrl: process.env.ETHEREUM_FORK_URL ?? mainnet.rpcUrls.default.http[0],
      port: ethereumAnvilPort,
    })
    const client = createTestClient({
      chain: hemi,
      mode: 'anvil',
      transport: http(hemiFork.url),
    })
      .extend(publicActions)
      .extend(walletActions)
    await client.setStorageAt({
      address: hemiTokenAddress,
      index: getBalanceSlot(TEST_ADDRESS),
      value: toHex(fundedHemiBalance, { size: 32 }),
    })
    execFileSync(
      process.execPath,
      [
        fileURLToPath(
          new URL('../scripts/hemi-earn/index.ts', import.meta.url),
        ),
        'setup',
        '--address',
        TEST_ADDRESS,
        '--fork-url',
        hemiFork.url,
      ],
      { stdio: ['ignore', 'ignore', 'inherit'] },
    )
    // The single-fork sandbox maps the remote asset to the Hemi token.
    const owner = await client.readContract({
      abi: routerSetupAbi,
      address: hemiEarnRouterAddress,
      functionName: 'owner',
    })
    await client.impersonateAccount({ address: owner })
    try {
      await client.setBalance({ address: owner, value: parseEther('1') })
      const hash = await client.writeContract({
        abi: routerSetupAbi,
        account: owner,
        address: hemiEarnRouterAddress,
        args: [
          hemiBtcAddress,
          svetBtcAddress,
          hemiBtcRemoteProd,
          svetBtcAddress,
          true,
        ],
        chain: hemi,
        functionName: 'updateAssetData',
      })
      const receipt = await client.waitForTransactionReceipt({ hash })
      if (receipt.status !== 'success') {
        throw new Error('Failed to configure the Ethereum asset on the router')
      }
    } finally {
      await client.stopImpersonatingAccount({ address: owner })
    }
  } catch (error) {
    await stop()
    throw error
  }
  return stop
}
