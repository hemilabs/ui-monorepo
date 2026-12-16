import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { gunzipSync } from 'node:zlib'
import {
  type Abi,
  type Address,
  createWalletClient,
  type Hex,
  http,
  isAddressEqual,
  maxUint256,
  pad,
  parseEther,
  stringToHex,
  toHex,
} from 'viem'

import { loadArtifact } from './artifacts.ts'
import { scriptArgs } from './cli.ts'
import {
  agentProd,
  defaultDeployerPk,
  defaultForkUrl,
  gatewayProd,
  hemiBtcProd,
  hemiBtcRemoteProd,
  routerProd,
  sanctionsOracleProd,
  stakingProd,
  usdGatewayProd,
  vetBtcProd,
} from './constants.ts'
import { anvilRpc, buildClients } from './rpcClients.ts'

export type DeployedMocks = {
  agent: Address
  gateway: Address
  hemiBTC: Address
  router: Address
  staking: Address
  vetBTC: Address
}

type DumpedState = {
  accounts: Record<string, { code: Hex; storage: Record<string, Hex> }>
}

// Solidity stores a short string inline, with its length times two in the last byte.
const shortStringSlot = function (value: string) {
  const bytes = stringToHex(value, { size: 32 })
  return `${bytes.slice(0, -2)}${toHex(value.length * 2, { size: 1 }).slice(2)}` as Hex
}

export async function deployMocks({
  deployerPk = defaultDeployerPk,
  forkUrl = defaultForkUrl,
}: {
  deployerPk?: Hex
  forkUrl?: string
}): Promise<DeployedMocks> {
  const { publicClient, walletClient } = await buildClients({
    deployerPk,
    forkUrl,
  })
  const account = walletClient.account!

  async function deploy(params: {
    args?: readonly unknown[]
    artifact: { abi: Abi; bytecode: Hex }
    label: string
  }) {
    const hash = await walletClient.deployContract({
      abi: params.artifact.abi,
      account,
      args: (params.args ?? []) as never,
      bytecode: params.artifact.bytecode,
      chain: walletClient.chain,
    })
    const receipt = await publicClient.waitForTransactionReceipt({ hash })
    if (receipt.status !== 'success') {
      throw new Error(`${params.label} deploy reverted (tx ${hash})`)
    }
    if (!receipt.contractAddress) {
      throw new Error(`${params.label} deploy did not return an address`)
    }
    return receipt.contractAddress
  }

  async function writeAndWait(params: {
    abi: Abi
    address: Address
    args: readonly unknown[]
    from?: Address
    functionName: string
    label: string
  }) {
    const client = params.from
      ? createWalletClient({
          account: params.from,
          chain: walletClient.chain,
          transport: http(forkUrl),
        })
      : walletClient
    if (params.from) {
      await anvilRpc({
        forkUrl,
        method: 'anvil_impersonateAccount',
        params: [params.from],
      })
      await anvilRpc({
        forkUrl,
        method: 'anvil_setBalance',
        params: [params.from, toHex(parseEther('1'))],
      })
    }
    const hash = await client.writeContract({
      abi: params.abi,
      account: params.from ?? account,
      address: params.address,
      args: params.args as never,
      chain: walletClient.chain,
      functionName: params.functionName as never,
    })
    const receipt = await publicClient.waitForTransactionReceipt({ hash })
    if (params.from) {
      await anvilRpc({
        forkUrl,
        method: 'anvil_stopImpersonatingAccount',
        params: [params.from],
      })
    }
    if (receipt.status !== 'success') {
      throw new Error(`${params.label} reverted (tx ${hash})`)
    }
    console.log(`  ✓ ${params.label}`)
  }

  // Deploy a mock locally so its constructor runs and any immutables are
  // baked into the runtime code, then anvil_setCode that runtime at the
  // target production address. Storage at the target starts empty —
  // callers re-apply storage-backed state via setters afterwards.
  async function aliasCode(params: {
    artifact: { abi: Abi; bytecode: Hex }
    ctorArgs?: readonly unknown[]
    label: string
    prod: Address
  }) {
    const tempAddr = await deploy({
      args: params.ctorArgs,
      artifact: params.artifact,
      label: `${params.label} (temp)`,
    })
    const runtime = await publicClient.getBytecode({ address: tempAddr })
    // getBytecode returns undefined for no-code addresses and '0x' for an
    // empty runtime — treat both as "no code to alias".
    if (!runtime || runtime === '0x') {
      throw new Error(`No runtime code at ${tempAddr} for ${params.label}`)
    }
    await anvilRpc({
      forkUrl,
      method: 'anvil_setCode',
      params: [params.prod, runtime],
    })
    console.log(`  ✓ setCode  ${params.label.padEnd(10)} @ ${params.prod}`)
  }

  async function aliasCodeAndStorage(params: {
    artifact: { abi: Abi; bytecode: Hex }
    ctorArgs?: readonly unknown[]
    label: string
    prod: Address
  }) {
    const tempAddr = await deploy({
      args: params.ctorArgs,
      artifact: params.artifact,
      label: `${params.label} (temp)`,
    })
    const dump = await anvilRpc<Hex>({
      forkUrl,
      method: 'anvil_dumpState',
      params: [],
    })
    if (!dump) {
      throw new Error('anvil_dumpState returned no state')
    }
    const state = JSON.parse(
      gunzipSync(Buffer.from(dump.slice(2), 'hex')).toString(),
    ) as DumpedState
    const findAccount = (target: Address) =>
      Object.entries(state.accounts).find(([address]) =>
        isAddressEqual(address as Address, target),
      )?.[1]
    const temp = findAccount(tempAddr)
    if (!temp) {
      throw new Error(`No dumped state for ${params.label} at ${tempAddr}`)
    }
    const previousSlots = Object.keys(findAccount(params.prod)?.storage ?? {})
    // eslint-disable-next-line no-restricted-syntax -- clear storage slots sequentially before installing the mock
    for (const slot of previousSlots) {
      await anvilRpc({
        forkUrl,
        method: 'anvil_setStorageAt',
        params: [params.prod, pad(slot as Hex), pad('0x0')],
      })
    }
    await anvilRpc({
      forkUrl,
      method: 'anvil_setCode',
      params: [params.prod, temp.code],
    })
    // eslint-disable-next-line no-restricted-syntax -- copy mock storage slots sequentially
    for (const [slot, value] of Object.entries(temp.storage)) {
      await anvilRpc({
        forkUrl,
        method: 'anvil_setStorageAt',
        params: [params.prod, pad(slot as Hex), pad(value)],
      })
    }
    console.log(
      `  ✓ setCode+storage ${params.label.padEnd(10)} @ ${params.prod}`,
    )
  }

  const erc20Mock = loadArtifact('LabeledERC20Mock')
  const peggedTokenMock = loadArtifact('PeggedTokenMock')
  const gatewayMock = loadArtifact('PreviewableGatewayMock')
  const stakingVaultMock = loadArtifact('CooldownAwareStakingVaultMock')
  const routerMock = loadArtifact('ToggleableRouter')
  const agentMock = loadArtifact('ToggleableAgent')
  const treasuryMock = loadArtifact('TreasuryMock')
  const aggregatorMock = loadArtifact('AggregatorV3Mock')

  console.log('\nPhase 1 — anvil_setCode Vetro mocks at production addresses:')
  await aliasCode({
    artifact: peggedTokenMock,
    label: 'vetBTC',
    prod: vetBtcProd,
  })
  await aliasCode({
    artifact: gatewayMock,
    ctorArgs: [vetBtcProd],
    label: 'Gateway',
    prod: gatewayProd,
  })
  await aliasCode({
    artifact: gatewayMock,
    ctorArgs: [vetBtcProd],
    label: 'USD Gateway',
    prod: usdGatewayProd,
  })
  // ERC4626Mock's constructor reads asset_.decimals(), so the pegged-token
  // alias must exist before the staking mock deploys.
  await aliasCode({
    artifact: stakingVaultMock,
    ctorArgs: [vetBtcProd],
    label: 'Staking',
    prod: stakingProd,
  })

  // Returns 32 zero bytes for any call, so no wallet is sanctioned.
  await anvilRpc({
    forkUrl,
    method: 'anvil_setCode',
    params: [sanctionsOracleProd, '0x60206000f3'],
  })
  console.log(`  ✓ setCode  Sanctions  @ ${sanctionsOracleProd}`)

  console.log('\nPhase 2 — wire state at aliased addresses:')
  await writeAndWait({
    abi: peggedTokenMock.abi,
    address: vetBtcProd,
    args: [gatewayProd],
    functionName: 'setGateway',
    label: 'vetBTC.setGateway(gatewayProd)',
  })
  await writeAndWait({
    abi: gatewayMock.abi,
    address: gatewayProd,
    args: [10_000n],
    functionName: 'setDepositRateBps',
    label: 'Gateway.setDepositRateBps(10000)',
  })
  await writeAndWait({
    abi: gatewayMock.abi,
    address: gatewayProd,
    args: [10_000n],
    functionName: 'setRedeemRateBps',
    label: 'Gateway.setRedeemRateBps(10000)',
  })
  // The portal reads every gateway's treasury, so the USD one needs one too.
  const btcTreasury = await deploy({
    artifact: treasuryMock,
    label: 'BTC treasury',
  })
  // The portal reads this token's symbol, and the fork has no code there.
  await aliasCode({
    artifact: erc20Mock,
    label: 'hemiBTC (Ethereum)',
    prod: hemiBtcRemoteProd,
  })
  await writeAndWait({
    abi: erc20Mock.abi,
    address: hemiBtcRemoteProd,
    args: ['Hemi Bitcoin', 'hemiBTC'],
    functionName: 'setLabel',
    label: 'hemiBTC (Ethereum).setLabel',
  })
  const btcOracle = await deploy({
    args: [100_000_000n, 8],
    artifact: aggregatorMock,
    label: 'hemiBTC oracle',
  })
  await writeAndWait({
    abi: treasuryMock.abi,
    address: btcTreasury,
    args: [hemiBtcRemoteProd, stakingProd, btcOracle, 0n, true, true, 8],
    functionName: 'setTokenConfig',
    label: 'btcTreasury.setTokenConfig(hemiBTC)',
  })
  const usdTreasury = await deploy({
    artifact: treasuryMock,
    label: 'USD treasury',
  })
  // eslint-disable-next-line no-restricted-syntax -- wait for each gateway setup transaction before sending the next
  for (const [label, gateway, treasury] of [
    ['Gateway', gatewayProd, btcTreasury],
    ['USD Gateway', usdGatewayProd, usdTreasury],
  ] as const) {
    await writeAndWait({
      abi: gatewayMock.abi,
      address: gateway,
      args: [treasury],
      functionName: 'setTreasury',
      label: `${label}.setTreasury`,
    })
    await writeAndWait({
      abi: gatewayMock.abi,
      address: gateway,
      args: [maxUint256],
      functionName: 'setMaxDeposit',
      label: `${label}.setMaxDeposit(max)`,
    })
  }
  // The share isn't in the token list, so the portal reads its symbol on-chain.
  // eslint-disable-next-line no-restricted-syntax -- write staking metadata slots sequentially
  for (const [slot, value] of [
    [3n, 'Staked Vetro BTC'],
    [4n, 'svetBTC'],
  ] as const) {
    await anvilRpc({
      forkUrl,
      method: 'anvil_setStorageAt',
      params: [stakingProd, toHex(slot, { size: 32 }), shortStringSlot(value)],
    })
  }
  console.log('  ✓ staking name/symbol')

  async function assertRouterWiring(field: 'remoteShare' | 'share') {
    const [peer, assetData] = await Promise.all([
      publicClient.readContract({
        abi: routerMock.abi,
        address: routerProd,
        functionName: 'peerAddress',
      }) as Promise<Hex>,
      publicClient.readContract({
        abi: routerMock.abi,
        address: routerProd,
        args: [hemiBtcProd],
        functionName: 'assetsData',
      }) as Promise<Record<typeof field, Address>>,
    ])
    if (!isAddressEqual(`0x${peer.slice(-40)}`, agentProd)) {
      throw new Error(
        `Router peer is ${peer}, expected the Agent ${agentProd}. The production Router's storage layout may have changed.`,
      )
    }
    if (!isAddressEqual(assetData[field], stakingProd)) {
      throw new Error(
        `Router assetsData(hemiBTC).${field} is ${assetData[field]}, expected ${stakingProd}. The production Router's storage layout may have changed.`,
      )
    }
    console.log(`  ✓ router wiring checked (${field})`)
  }

  console.log('\nPhase 3 — Router + Agent at production addresses:')
  await aliasCode({
    artifact: routerMock,
    ctorArgs: [hemiBtcProd, stakingProd],
    label: 'Router',
    prod: routerProd,
  })
  await assertRouterWiring('remoteShare')
  await aliasCodeAndStorage({
    artifact: agentMock,
    ctorArgs: [hemiBtcProd, stakingProd],
    label: 'Agent',
    prod: agentProd,
  })
  await writeAndWait({
    abi: agentMock.abi,
    address: agentProd,
    args: [routerProd],
    functionName: 'setPeer',
    label: 'agent.setPeer(router)',
  })
  await writeAndWait({
    abi: agentMock.abi,
    address: agentProd,
    args: [account.address],
    functionName: 'addKeeper',
    label: 'agent.addKeeper(deployer)',
  })
  const routerOwner = (await publicClient.readContract({
    abi: routerMock.abi,
    address: routerProd,
    functionName: 'owner',
  })) as Address
  await writeAndWait({
    abi: routerMock.abi,
    address: routerProd,
    args: [hemiBtcProd, stakingProd, hemiBtcProd, stakingProd, true],
    from: routerOwner,
    functionName: 'updateAssetData',
    label: 'router.updateAssetData(hemiBTC)',
  })
  await assertRouterWiring('share')

  console.log('\nPhase 4 — enable cooldown (1 day):')
  await writeAndWait({
    abi: stakingVaultMock.abi,
    address: stakingProd,
    args: [true],
    functionName: 'updateCooldownEnabled',
    label: 'staking.updateCooldownEnabled(true)',
  })
  await writeAndWait({
    abi: stakingVaultMock.abi,
    address: stakingProd,
    args: [86_400n],
    functionName: 'updateCooldownDuration',
    label: 'staking.updateCooldownDuration(86400)',
  })

  return {
    agent: agentProd,
    gateway: gatewayProd,
    hemiBTC: hemiBtcProd,
    router: routerProd,
    staking: stakingProd,
    vetBTC: vetBtcProd,
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    args: scriptArgs(),
    options: {
      'deployer-pk': { type: 'string' },
      'fork-url': { short: 'f', type: 'string' },
    },
    strict: true,
  })
  const deployed = await deployMocks({
    deployerPk: (values['deployer-pk'] as Hex | undefined) ?? undefined,
    forkUrl: values['fork-url'],
  })
  console.log('\nDeployed addresses:')
  Object.entries(deployed).forEach(function ([key, addr]) {
    console.log(`  ${key.padEnd(10)} ${addr}`)
  })
}
