# hemi-tunnel-actions

viem actions to move ETH and ERC-20 tokens between Ethereum (L1) and Hemi (L2) through the OP Stack standard bridge: deposits, and the three steps of a withdrawal (initiate, prove, finalize).

The portal's tunnel page uses it for every EVM operation. Bitcoin tunneling is not part of this package.

## Setup

The deposit and initiate actions take the L1 and L2 chains as viem `Chain` objects (`l1Chain`, `l2Chain`). The bridge addresses come from the L2 chain definition, which must declare `contracts.l1StandardBridge` and `contracts.l2Bridge` for the L1 chain id. The `hemi` and `hemiSepolia` chains from `hemi-viem` already do.

The prove and finalize actions take no chains: they read them from their clients, so `l1WalletClient`, `l1PublicClient` and `l2PublicClient` must have `chain` set.

## Usage

```ts
import { hemi } from 'hemi-viem'
import { depositEth } from 'hemi-tunnel-actions'
import { parseEther } from 'viem'
import { mainnet } from 'viem/chains'

const { emitter, promise } = depositEth({
  account,
  amount: parseEther('0.1'),
  l1Chain: mainnet,
  l1PublicClient,
  l1WalletClient,
  l2Chain: hemi,
})

emitter.on('deposit-failed-validation', reason => console.error(reason))
emitter.on('deposit-transaction-succeeded', receipt =>
  console.log('Deposited in', receipt.transactionHash),
)

await promise
```

## Exports

Each action returns `{ emitter, promise }`: the emitter reports every step of the transaction, and the promise settles when the action ends.

### Deposit (L1 to L2)

- `depositEth({ account, amount, l1Chain, l1PublicClient, l1WalletClient, l2Chain, to })`: deposits ETH. `to` defaults to `account`.
- `depositErc20({ account, amount, approvalAmount, l1Chain, l1PublicClient, l1TokenAddress, l1WalletClient, l2Chain, l2TokenAddress, to })`: approves the bridge when the allowance is short, then deposits the token. `approvalAmount` defaults to `amount`.
- `encodeDepositEth(to)`, `encodeDepositErc20({ amount, l1TokenAddress, l2TokenAddress, to })`: encode the deposit calls, for gas estimates.

### Withdrawal (L2 to L1)

1. `initiateWithdrawEth({ account, amount, l1Chain, l2Chain, l2PublicClient, l2TokenAddress, l2WalletClient, to })` or `initiateWithdrawErc20(...)` with the same parameters: starts the withdrawal on L2. `encodeInitiateWithdraw({ amount, l2TokenAddress, to })` encodes the call.
2. `proveWithdrawal({ account, l1WalletClient, l2PublicClient, withdrawalTransactionHash })`: proves the withdrawal on L1. `prepareProveWithdrawal({ account, hash, l1PublicClient, l2PublicClient })` returns a promise with the prove request, for gas estimates. Its clients must be extended with viem's `publicActionsL1()` and `publicActionsL2()`.
3. `finalizeWithdrawal({ account, l1WalletClient, l2PublicClient, withdrawalTransactionHash })`: releases the funds on L1.

### Event maps

`DepositErc20Events` (which also covers `depositEth`), `WithdrawEvents`, `ProveEvents` and `FinalizeEvents`.

## Things to know

- **Validation fails as an event, not an exception.** Each action checks its inputs first, and emits `*-failed-validation` with the reason instead of sending the transaction.
- **Prove and finalize need the right L1 status.** They don't wait for it: `proveWithdrawal` only runs when viem's `getWithdrawalStatus` reports `ready-to-prove`, and `finalizeWithdrawal` only at `ready-to-finalize`. Otherwise they fail validation with the current status. The waiting time between the steps comes from the chain, not from this package.
