import { startAnvilFork } from '@hemilabs/anvil-fork-setup'
import { TEST_ADDRESS } from '@hemilabs/anvil-fork-setup/utils'
import { hemi } from 'hemi-viem'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
  createTestClient,
  encodeAbiParameters,
  http,
  keccak256,
  toHex,
} from 'viem'
import { setStorageAt } from 'viem/actions'

import { anvilPort } from './anvil'
import { fundedHemiBalance, hemiTokenAddress } from './hemiToken'

const getBalanceSlot = (account: `0x${string}`) =>
  keccak256(
    encodeAbiParameters(
      [{ type: 'address' }, { type: 'uint256' }],
      [account, BigInt(0)],
    ),
  )

export default async function globalSetup() {
  const { stop, url } = await startAnvilFork({
    chainId: hemi.id,
    forkUrl: process.env.HEMI_FORK_URL ?? hemi.rpcUrls.default.http[0],
    port: anvilPort,
  })
  try {
    await setStorageAt(
      createTestClient({ chain: hemi, mode: 'anvil', transport: http(url) }),
      {
        address: hemiTokenAddress,
        index: getBalanceSlot(TEST_ADDRESS),
        value: toHex(fundedHemiBalance, { size: 32 }),
      },
    )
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
        url,
      ],
      { stdio: ['ignore', 'ignore', 'inherit'] },
    )
  } catch (error) {
    await stop()
    throw error
  }
  return stop
}
