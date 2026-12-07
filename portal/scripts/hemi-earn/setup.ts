import { startAnvilFork } from '@hemilabs/anvil-fork-setup'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { isAddress, type Address, type Hex } from 'viem'
import { hemi } from 'viem/chains'

import { scriptArgs } from './cli.ts'
import { defaultDeployerPk } from './constants.ts'
import { deployMocks } from './deployMocks.ts'
import { fundAccount } from './fundAccount.ts'

const boxWidth = 78

export async function runSetup(argv: string[]) {
  const { values } = parseArgs({
    args: argv,
    options: {
      'address': { short: 'a', type: 'string' },
      'deployer-pk': { type: 'string' },
      'fork-url': { short: 'f', type: 'string' },
      'port': { short: 'p', type: 'string' },
      'upstream-rpc': { short: 'u', type: 'string' },
    },
    strict: true,
  })

  if (!values.address || !isAddress(values.address, { strict: false })) {
    console.error(
      'Usage: pnpm --filter portal sandbox:hemi-earn -- setup --address 0xYourEOA',
    )
    console.error('  [-p PORT]              port for the fork (default 8545)')
    console.error(
      '  [-u UPSTREAM_RPC]      RPC to fork from (default Hemi mainnet)',
    )
    console.error(
      '  [-f FORK_URL]          use an anvil already running at this URL',
    )
    console.error(
      '                         (skips auto-start; --port/--upstream-rpc ignored)',
    )
    process.exit(1)
  }

  const userAddress = values.address as Address
  const deployerPk =
    (values['deployer-pk'] as Hex | undefined) ?? defaultDeployerPk

  let forkUrl: string
  if (values['fork-url']) {
    forkUrl = values['fork-url']
    console.log(`\nUsing existing anvil at ${forkUrl}`)
  } else {
    const port = values.port ? Number(values.port) : 8545
    const upstreamRpc = values['upstream-rpc'] ?? hemi.rpcUrls.default.http[0]
    console.log(`\nStarting anvil fork of ${upstreamRpc} on port ${port}…`)
    const fork = await startAnvilFork({
      chainId: hemi.id,
      forkUrl: upstreamRpc,
      port,
    })
    forkUrl = fork.url
    // The child process is detached (unref'd) so anvil keeps running after
    // this script exits — the dev needs it alive for portal interactions.
    console.log(`  ✓ anvil pid=${fork.pid} listening at ${forkUrl}`)
  }
  console.log(`User:     ${userAddress}`)

  const deployed = await deployMocks({ deployerPk, forkUrl })

  await fundAccount({ address: userAddress, forkUrl })

  const bar = '═'.repeat(boxWidth)
  console.log(`\n╔${bar}╗`)
  console.log(`║${'  Hemi Earn sandbox ready.'.padEnd(boxWidth)}║`)
  console.log(`╠${bar}╣`)
  Object.entries(deployed).forEach(function ([label, addr]) {
    const line = `  ${label.padEnd(10)} ${addr}`.padEnd(boxWidth)
    console.log(`║${line}║`)
  })
  console.log(`╚${bar}╝`)

  console.log('\nPoint the portal at the fork with these env vars:')
  console.log(`  VITE_CUSTOM_RPC_URL_HEMI_MAINNET=${forkUrl}`)
  console.log(`  VITE_CUSTOM_RPC_URL_MAINNET=${forkUrl}`)
  console.log('  VITE_ENABLE_HEMI_EARN_PAGE=true')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await runSetup(scriptArgs())
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error(`\n✗ Sandbox setup failed: ${message}`)
    console.error(
      '  The anvil fork may be in a partial state. Restart anvil and re-run.',
    )
    process.exit(1)
  }
}
