import { sVetBtcAddress } from '@vetro-protocol/earn'
import {
  hemiEarnAgentAbi,
  hemiEarnAgentAddress,
  hemiEarnRouterAbi,
  hemiEarnRouterAddress,
} from '@vetro-protocol/hemi-earn'
import { erc20Abi, type Hash, parseAbiItem } from 'viem'
import {
  readContract,
  waitForTransactionReceipt,
  writeContract,
} from 'viem/actions'

import { createHemiClient, createTestWalletClient } from './anvil'

export const hemiBtcAddress = '0xAA40c0c7644e0b2B224509571e10ad20d9C4ef28'

export const svetBtcAddress = sVetBtcAddress

export const unstakeRequestedEvent = parseAbiItem(
  'event UnstakeRequested(uint256 indexed requestId, uint256 claimableAt)',
)

const waitForSuccess = async function (hash: Hash) {
  const receipt = await waitForTransactionReceipt(createHemiClient(), { hash })
  if (receipt.status !== 'success') {
    throw new Error(`Transaction ${hash} reverted`)
  }
  return receipt
}

export const depositToHemiEarn = async function (amount: bigint) {
  const walletClient = createTestWalletClient()
  const { account } = walletClient
  await waitForSuccess(
    await writeContract(walletClient, {
      abi: erc20Abi,
      address: hemiBtcAddress,
      args: [hemiEarnRouterAddress, amount],
      functionName: 'approve',
    }),
  )
  const fee = await readContract(createHemiClient(), {
    abi: hemiEarnRouterAbi,
    address: hemiEarnRouterAddress,
    args: [hemiBtcAddress, amount, BigInt(0)],
    functionName: 'quoteDeposit',
  })
  await waitForSuccess(
    await writeContract(walletClient, {
      abi: hemiEarnRouterAbi,
      address: hemiEarnRouterAddress,
      args: [
        hemiBtcAddress,
        amount,
        BigInt(0),
        account.address,
        account.address,
        true,
        BigInt(0),
      ],
      functionName: 'requestDeposit',
      value: fee,
    }),
  )
}

export const claimUnstake = async (requestId: bigint) =>
  waitForSuccess(
    await writeContract(createTestWalletClient(), {
      abi: hemiEarnAgentAbi,
      address: hemiEarnAgentAddress,
      args: [requestId],
      functionName: 'claimUnstake',
    }),
  )
