# ve-hemi-actions

viem actions to read and manage veHEMI positions: lock HEMI, add to a lock, extend it, toggle its auto-relock and withdraw it, plus the reads for weight, voting power and delegation.

Each position is an NFT identified by its `tokenId`.

## Supported chains

| Chain        | `VeHemi`                                     |
| ------------ | -------------------------------------------- |
| Hemi Sepolia | `0x54e24e64653F97477872D320c4d116D03a201493` |
| Hemi         | `0x371d3718D5b7F75EAb050FAe6Da7DF3092031c89` |

`getVeHemiContractAddress` throws on any other chain. Every action reads the chain from its client, so the client must have `chain` set.

## Usage

```ts
import { getLockEvent, MaxLockDurationSeconds } from 've-hemi-actions'
import { createLock } from 've-hemi-actions/actions'
import { parseEther } from 'viem'

const { emitter, promise } = createLock({
  account,
  amount: parseEther('100'),
  lockDurationInSeconds: MaxLockDurationSeconds,
  walletClient,
})

emitter.on('lock-creation-failed-validation', reason => console.error(reason))
emitter.on('lock-creation-transaction-succeeded', function (receipt) {
  console.log('Locked as', getLockEvent(receipt)?.tokenId)
})

await promise
```

## Exports

From `ve-hemi-actions`:

- `getVeHemiContractAddress(chainId)`: the address above.
- `MinLockDurationSeconds`, `MaxLockDurationSeconds`: the shortest (two epochs) and longest (four years) lock, in seconds.
- `SixDaysSeconds`, `halfEpochSeconds`, `snapToEpoch(timestamp)`: the epoch length, half of it, and a timestamp rounded down to the start of its epoch.
- `minLockAmount`: the smallest amount a new lock accepts, 10 HEMI in wei.
- `validateCreateLockInputs({ account, amount, approvalAmount, chainId, lockDurationInSeconds })`: the input checks `createLock` runs before it sends anything. Returns the reason as a string, or `undefined` when the inputs are valid.
- `getLockEvent(receipt)`: the `Lock` event of a lock creation receipt (`lockDuration`, `tokenId`, `ts`), to learn the new `tokenId`.
- `AutoRelockEvents`, `CreateLockEvents`, `IncreaseAmountEvents`, `IncreaseUnlockTimeEvents`, `WithdrawEvents`: the event maps of the wallet actions.

From `ve-hemi-actions/actions`:

### Public actions

- `getLockedBalance(client, tokenId)`: the locked `amount` and the `end` the contract stores.
- `getAutoRelockStatus(client, tokenIds)`: `effectiveLockEnd` and `isAutoRelockEnabled` of each position.
- `getLivePositionClass(client, tokenId)`: `forfeitable` and `transferableAfter` of a position.
- `getTransferableAfter(client, tokenIds)`: `transferableAfter` of each position.
- `getPositionWeight(client, tokenId, now)`: the weight of a position at `now` (`current`), and the weight auto-relock keeps it at (`relocked`).
- `getTotalVotingPower({ client, ownerAddress })`: the votes of an address.
- `getPositionVotingPowerDetails({ client, ownerAddress, tokenId })`: the `delegatee`, whether the position is delegated away, and the voting power it gives its owner.
- `getPositionsDelegatedAway({ client, ownerAddress, tokenIds })`: whether each position is delegated away, keyed by `tokenId` as a string.
- `getPositionsVotingPowerSum({ client, ownerAddress, tokenIds })`: the voting power the positions give their owner, summed.
- `getTotalLocked(client)`: the HEMI locked across all positions.

### Wallet actions

Each wallet action returns `{ emitter, promise }`: the emitter reports every step of the transaction, and the promise settles when the action ends. Each has an `encode*` twin that encodes the same call, for gas estimates and batches.

- `createLock({ account, amount, approvalAmount, autoRelock, lockDurationInSeconds, walletClient })`: approves HEMI when the allowance is short, then locks it. With `autoRelock: true` the lock starts with auto-relock on.
- `increaseAmount({ account, additionalAmount, approvalAdditionalAmount, autoRelockSupported, tokenId, walletClient })`: approves when needed, then adds HEMI to a lock.
- `increaseUnlockTime({ account, autoRelockSupported, lockDurationInSeconds, tokenId, walletClient })`: extends a lock. `lockDurationInSeconds` is the new duration counted from now, not the time to add, and the new end is rounded down to the start of an epoch, so it must land after the current one.
- `toggleAutoRelock({ account, enable, tokenId, walletClient })`: turns auto-relock on or off.
- `withdraw({ account, autoRelockSupported, tokenId, walletClient })`: withdraws an expired lock. It doesn't record the position's class first, so unclaimed epoch rewards can be lost for good. To unlock a position, use `captureAndWithdraw` from [`ve-hemi-epoch-rewards`](../ve-hemi-epoch-rewards) instead.

## Things to know

- **Validation fails as an event, not an exception.** Each wallet action checks its inputs first, and emits `*-failed-validation` with the reason instead of sending the transaction.
- **`approvalAmount` can be larger than the amount.** It sets how much is approved, so a caller can approve more than one lock needs. It can't be smaller.
- **Use `effectiveLockEnd` for positions with auto-relock on.** Their `end` isn't updated. Pass `autoRelockSupported: false` only for a contract without auto-relock.
- **A lock with auto-relock on can't be withdrawn.** Turn it off first and wait for the lock to end.

## Build

`pnpm build` compiles the package into `dist` for the `compiled` export condition. The backend images use it (`NODE_OPTIONS=--conditions=compiled`), because Node can't run the raw `.ts` from `node_modules`. The portal and local development use the `.ts` sources.
