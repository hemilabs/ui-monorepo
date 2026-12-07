import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import {
  type Address,
  encodeAbiParameters,
  erc20Abi,
  isAddress,
  keccak256,
  parseEther,
  parseUnits,
  toHex,
} from 'viem'

import { scriptArgs } from './cli.ts'
import {
  defaultDeployerPk,
  defaultForkUrl,
  gatewayProd,
  hemiBtcProd,
} from './constants.ts'
import { anvilRpc, buildClients } from './rpcClients.ts'

const hemiBtcBalancesSlot = 0n

export async function fundAccount({
  address,
  forkUrl = defaultForkUrl,
}: {
  address: Address
  forkUrl?: string
}) {
  const { publicClient } = await buildClients({
    deployerPk: defaultDeployerPk,
    forkUrl,
  })

  console.log('\nFunding:')
  await anvilRpc({
    forkUrl,
    method: 'anvil_setBalance',
    params: [address, toHex(parseEther('100'))],
  })
  console.log(`  ✓ anvil_setBalance ${address} → 100 ETH`)

  const balances: [string, Address, bigint][] = [
    ['hemiBTC (user)', address, parseUnits('10', 8)],
    ['hemiBTC (gateway liquidity)', gatewayProd, parseUnits('100', 8)],
  ]
  // eslint-disable-next-line no-restricted-syntax -- verify each balance after its sequential storage update
  for (const [label, holder, amount] of balances) {
    const getBalance = () =>
      publicClient.readContract({
        abi: erc20Abi,
        address: hemiBtcProd,
        args: [holder],
        functionName: 'balanceOf',
      })
    if ((await getBalance()) >= amount) {
      console.log(`  ✓ ${label} (already funded)`)
      continue
    }
    await anvilRpc({
      forkUrl,
      method: 'anvil_setStorageAt',
      params: [
        hemiBtcProd,
        keccak256(
          encodeAbiParameters(
            [{ type: 'address' }, { type: 'uint256' }],
            [holder, hemiBtcBalancesSlot],
          ),
        ),
        toHex(amount, { size: 32 }),
      ],
    })
    const balance = await getBalance()
    if (balance !== amount) {
      throw new Error(
        `Setting ${label} left a balance of ${balance}, expected ${amount}. hemiBTC's balances may no longer be at slot ${hemiBtcBalancesSlot}.`,
      )
    }
    console.log(`  ✓ ${label}`)
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    args: scriptArgs(),
    options: {
      'address': { short: 'a', type: 'string' },
      'fork-url': { short: 'f', type: 'string' },
    },
    strict: true,
  })

  if (!values.address || !isAddress(values.address, { strict: false })) {
    console.error('Usage: node fundAccount.ts --address 0x... [-f forkUrl]')
    process.exit(1)
  }

  await fundAccount({
    address: values.address as Address,
    forkUrl: values['fork-url'],
  })
}
