# hemi-viem-stake-actions

viem actions for the Hemi `StakeManager` contract, the token staking behind the portal's stake dashboard (`/stake/dashboard`): stake ETH or an allowlisted token, unstake it, and read the staked balance.

It is a different contract from veHEMI, whose actions live in [`ve-hemi-actions`](../ve-hemi-actions).

## Supported chains

| Chain        | `StakeManager`                               |
| ------------ | -------------------------------------------- |
| Hemi Sepolia | `0x935CC431313C52427ccf45385138a136580bf59f` |
| Hemi         | `0x4F5E928763CBFaF5fFD8907ebbB0DAbd5f78bA83` |

The actions read the address from the client's `chain`, so the client must have one of these chains set.

## Usage

```ts
import { hemi } from 'hemi-viem'
import {
  hemiPublicStakeActions,
  hemiWalletStakeActions,
} from 'hemi-viem-stake-actions'
import { createPublicClient, createWalletClient, custom, http } from 'viem'

const publicClient = createPublicClient({
  chain: hemi,
  transport: http(),
}).extend(hemiPublicStakeActions())
const walletClient = createWalletClient({
  chain: hemi,
  transport: custom(window.ethereum),
}).extend(hemiWalletStakeActions())

const hash = await walletClient.stakeERC20Token({
  amount,
  forAccount: account,
  tokenAddress,
})
await publicClient.waitForTransactionReceipt({ hash })

const staked = await publicClient.stakedBalance({
  address: account,
  tokenAddress,
})
```

## Exports

From `hemi-viem-stake-actions`:

- `hemiPublicStakeActions()`, `hemiWalletStakeActions()`: extenders for `client.extend(...)`, which add the actions below to a viem client so they can be called without the client argument.
- `stakeManagerAddresses`: the addresses above, keyed by chain id.
- `encodeStakeErc20({ amount, forAccount, tokenAddress })`, `encodeStakeEth({ forAccount })`, `encodeUnstake({ amount, tokenAddress })`: encode the calls, for gas estimates.

From `hemi-viem-stake-actions/actions`:

### Public actions

- `stakedBalance(client, { address, tokenAddress })`: how much of a token an address has staked.
- `stakeTokenAllowlist(client, { address })`: whether a token can be staked.

### Wallet actions

`forAccount` is both the account that signs and the one the stake belongs to.

- `stakeERC20Token(client, { amount, forAccount, tokenAddress })`: stakes a token.
- `stakeETHToken(client, { amount, forAccount })`: stakes ETH, sent as the transaction value.
- `unstakeToken(client, { amount, forAccount, tokenAddress })`: unstakes a token.

## Things to know

- **The wallet actions return the transaction hash.** Unlike the other action packages, there is no emitter and no input validation: each one sends the transaction directly and leaves waiting for the receipt to the caller.
- **Approval is up to the caller.** `stakeERC20Token` doesn't check or request the token allowance for the `StakeManager`.
