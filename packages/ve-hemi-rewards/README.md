# ve-hemi-rewards

viem actions to read and collect the rewards of veHEMI positions from the `VeHemiRewards` contract.

This is the original rewards contract. The per-epoch rewards contract has its own package, [`ve-hemi-epoch-rewards`](../ve-hemi-epoch-rewards).

## Supported chains

| Chain        | `VeHemiRewards`                              |
| ------------ | -------------------------------------------- |
| Hemi Sepolia | `0xa6c5DE7512521Cb8d4c6bBA45dF9bbb280aB276d` |
| Hemi         | `0x0d85B6676d499c05FE06fcB6A3b620334Eb8012F` |

`getVeHemiRewardsContractAddress` throws on any other chain. Every action reads the chain from its client, so the client must have `chain` set.

## Usage

```ts
import { collectAllRewards } from 've-hemi-rewards/actions'

const { emitter, promise } = collectAllRewards({
  account,
  tokenId,
  walletClient,
})

emitter.on('collect-all-rewards-failed-validation', reason =>
  console.error(reason),
)
emitter.on('collect-all-rewards-transaction-succeeded', receipt =>
  console.log('Collected in', receipt.transactionHash),
)

await promise
```

## Exports

From `ve-hemi-rewards`:

- `getVeHemiRewardsContractAddress(chainId)`: the address above.
- `CollectAllRewardsEvents`: the event map of `collectAllRewards`.

From `ve-hemi-rewards/actions`:

### Public actions

- `getRewardTokens(client)`: the addresses of every reward token.
- `calculateRewards(client, tokenId, rewardToken)`: what a position can collect in one reward token.
- `getRewardPeriod(client, { timestamp, tokenAddress })`: the contract's `rewardPeriods` entry for a reward token at a timestamp in seconds. It throws on an invalid address or timestamp.

### Wallet actions

- `collectAllRewards({ account, addToPositionBPS, tokenId, walletClient })`: collects every reward token of a position. `addToPositionBPS` is the share of the HEMI rewards, in basis points, to add to the position instead of sending to the wallet, and defaults to `0`. Other reward tokens always go to the wallet. A non-zero value only works while the contract has compounding enabled. It returns `{ emitter, promise }`: the emitter reports every step of the transaction, and the promise settles when the action ends.
- `encodeCollectAllRewards({ addToPositionBPS, tokenId })`: encodes the same call, for gas estimates and batches.

## Things to know

- **Validation fails as an event, not an exception.** `collectAllRewards` emits `collect-all-rewards-failed-validation` with the reason instead of sending the transaction.

## Build

`pnpm build` compiles the package into `dist` for the `compiled` export condition, which lets Node load it from `node_modules` without the `.ts` sources when run with `NODE_OPTIONS=--conditions=compiled`.
