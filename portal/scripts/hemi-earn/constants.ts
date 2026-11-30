import { TEST_PRIVATE_KEY } from '@hemilabs/anvil-fork-setup/utils'
import { sVetBtcAddress } from '@vetro-protocol/earn'
import { gateways } from '@vetro-protocol/gateway'
import {
  hemiEarnAgentAddress,
  hemiEarnRouterAddress,
} from '@vetro-protocol/hemi-earn'
import { type Address } from 'viem'
import { sanctionsOracleAddresses } from 'viem-sanctions-oracle'

// Ethereum-side pegged token backing the vetBTC gateway. Not exported by any
// package — in production the portal reads `Gateway.PEGGED_TOKEN()` on-chain,
// but the sandbox setup needs the address BEFORE deploying the gateway. Update
// this if Vetro ever redeploys the pegged token contract.
export const vetBtcProd: Address = '0xf196C68233464A16CFDa319a47c21f4cECa62001'

export const hemiBtcProd: Address = '0xAA40c0c7644e0b2B224509571e10ad20d9C4ef28'
export const hemiBtcRemoteProd: Address =
  '0x06ea695B91700071B161A434fED42D1DcbAD9f00'

const findGateway = function (pegBaseSymbol: string) {
  const gateway = gateways.find(g => g.pegBaseSymbol === pegBaseSymbol)
  if (!gateway) {
    throw new Error(
      `No gateway with pegBaseSymbol='${pegBaseSymbol}' in @vetro-protocol/gateway`,
    )
  }
  return gateway.address
}

export const gatewayProd = findGateway('BTC')

export const usdGatewayProd = findGateway('USD')

export const routerProd: Address = hemiEarnRouterAddress

export const agentProd: Address = hemiEarnAgentAddress

const ethereumSanctionsOracle = sanctionsOracleAddresses[1]
if (!ethereumSanctionsOracle) {
  throw new Error('No Ethereum sanctions oracle in viem-sanctions-oracle')
}
export const sanctionsOracleProd: Address = ethereumSanctionsOracle

export const stakingProd: Address = sVetBtcAddress

export const defaultForkUrl = 'http://127.0.0.1:8545'

export const defaultDeployerPk = TEST_PRIVATE_KEY

export const defaultIntervalMiningSecs = 6
