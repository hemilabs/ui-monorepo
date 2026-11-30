# Hemi Earn — Local sandbox

Scripts to spin up and configure a local Hemi Earn sandbox against an Anvil fork of Hemi mainnet. Lets any contributor run the Hemi Earn UI end-to-end without external tooling.

## Prerequisites

- Node 24 (matches the repo `.nvmrc`) — required for native `.ts`.
- A test EOA — used to receive funded ETH and tokens.

Foundry (`anvil`) is auto-installed by [`@hemilabs/anvil-fork-setup`](https://www.npmjs.com/package/@hemilabs/anvil-fork-setup) on first run if it's not already on your `PATH`.

## Quick start

From the repo root:

```bash
pnpm --filter portal sandbox:hemi-earn -- setup --address 0xYourEOA
```

That single command starts an Anvil fork of Hemi mainnet on port 8545, deploys the mocks, funds the test account with ETH and hemiBTC, and enables cooldown. Anvil is detached (`child.unref()` inside `@hemilabs/anvil-fork-setup`), so it keeps running after the script exits and the portal can talk to it.

The `--` before the subcommand is required — otherwise pnpm intercepts flags like `--address` as its own options.

Every mock lives at the production address the portal already reads, via `anvil_setCode`: the Vetro mocks (`vetBTC`, both gateways, `Staking`), the Hemi Earn `Router` and `Agent`, and a stub at the Ethereum sanctions oracle that reports every wallet as not sanctioned, so the deposit screening passes. The deposit asset is the real hemiBTC, funded by writing its balance. So the portal needs no source changes: point it at the fork with the env vars `setup` prints at the end:

```bash
VITE_CUSTOM_RPC_URL_HEMI_MAINNET=http://127.0.0.1:8545
VITE_CUSTOM_RPC_URL_MAINNET=http://127.0.0.1:8545
VITE_ENABLE_HEMI_EARN_PAGE=true
```

The sandbox runs both chains on this one fork, so the Ethereum-side reads go to it too. The Router mock keeps the production Router's storage (owner, request ids, its peer), and `setup` checks that wiring after the alias: if a Vetro upgrade changes that storage layout, it fails there instead of leaving a half-working sandbox.

### Bring your own Anvil

If you already have Anvil running (say, from a separate workflow), point the setup at it and skip the auto-start:

```bash
pnpm --filter portal sandbox:hemi-earn -- setup \
  --address 0xYourEOA \
  --fork-url http://127.0.0.1:8547
```

### Custom port or upstream RPC

```bash
pnpm --filter portal sandbox:hemi-earn -- setup \
  --address 0xYourEOA \
  --port 8547 \
  --upstream-rpc https://your-hemi-rpc.example.com
```

## Subcommands

All sandbox actions are dispatched through a single pnpm script that forwards its first positional token to the matching handler:

```bash
pnpm --filter portal sandbox:hemi-earn -- <subcommand> [flags]
```

| Subcommand     | Purpose                                                                                                                      |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `setup`        | Start Anvil + deploy mocks + fund the test account.                                                                          |
| `mint`         | Mint from any ERC20-mock — top up an EOA or inject yield into the vault (see [Minting](#minting)).                           |
| `mining`       | Toggle Anvil's interval mining at runtime (see [Slow mining](#slow-mining)).                                                 |
| `relayer`      | Emulate the production keeper: claim mature cooldown redeems and bridge cancellation requests (see [Relayer](#relayer)).     |
| `fail-gateway` | Toggle `PreviewableGatewayMock` into a failure mode (see [Failure simulation](#failure-simulation)).                         |
| `keeper`       | Fire `Agent.cancel` / `Agent.retry` to simulate the "keeper wins the race" scenario (see [Keeper actions](#keeper-actions)). |

Building blocks used by `setup` (`deployMocks.ts`, `fundAccount.ts`) are still invocable directly for advanced cases:

```bash
node portal/scripts/hemi-earn/deployMocks.ts [flags]
node portal/scripts/hemi-earn/fundAccount.ts [flags]
```

### Common flags

Flags are parsed by the handler of each subcommand.

- `setup` — `--address` / `-a` (required), `--port` / `-p` (default `8545`), `--upstream-rpc` / `-u` (default `https://rpc.hemi.network/rpc`), `--fork-url` / `-f` (skips auto-start), `--deployer-pk` (default is Anvil's well-known account #0).
- `mint` — `--token` / `-t` (required), `--to` (required), `--amount` / `-n` (default `10`, parsed via `parseEther` — the sandbox mocks are 18-decimal, no `decimals()` lookup). Optional: `--fork-url` / `-f`, `--deployer-pk`.
- `mining` — `--seconds` / `-s` (default `6`, `0` returns to instant mining), `--fork-url` / `-f` (default `http://127.0.0.1:8545`).
- `relayer` — `--router` / `-r` and `--agent` / `-a` (default to the production addresses), `--fork-url` / `-f`, `--deployer-pk`, `--poll` (seconds between ticks, default `1`), `--from-block N` (first block to backfill from, default the first block after the fork), `--disable-autoclaim` (observe events but skip the claim; simulates a downed keeper).
- `fail-gateway` — either `--status` (read-only, prints the current state) or `--kind` / `-k` (`deposit` | `redeem`) + `--mode` / `-m` (`off` | `on` | `slippage` | `fee` | `unknown`). Optional: `--fork-url` / `-f`, `--deployer-pk`.
- `keeper` — `--action` (`cancel` | `retry`), `--request-id` / `-i` (uint256). Optional: `--agent` / `-a` (defaults to the production address). Also optional: `--value` (wei, used to top up `msg.value` under the mock's strict-fee mode), `--fork-url` / `-f`, `--deployer-pk`.

## Cooldown

The setup script enables cooldown on the staking vault with a 1-day duration, exercising the 2-step withdraw flow (request + claim after cooldown) by default. The claim step is dispatched by the production keeper; locally, run the [`relayer`](#relayer) subcommand alongside the portal to reproduce that behavior.

## Minting

The sandbox mocks expose the OpenZeppelin `mint(address,uint256)` shape. hemiBTC is the real token and can't be minted: `setup` funds the test account with 10 of it, and `node portal/scripts/hemi-earn/fundAccount.ts --address 0x…` funds another wallet the same way.

Minting is for injecting yield: mint the pegged token directly into the staking vault. That inflates `totalAssets()` without issuing new shares, so `convertToAssets(userShares)` grows proportionally and the portal's "Total earned" card starts showing profit.

```bash
# Inject 1 vetBTC of yield into the staking vault (Vetro-aliased addresses)
pnpm --filter portal sandbox:hemi-earn -- mint \
  --token 0xf196C68233464A16CFDa319a47c21f4cECa62001 \
  --to    0x0cB9D84d4bcEc8d3D5B2d99a6F07f4605325987e \
  --amount 1
```

## Slow mining

Slow-block mining is useful for reproducing intermediate UI states (pending tx spinners, cross-chain step indicators) without racing against Anvil's default instant mining. The `mining` subcommand toggles Anvil's `anvil_setIntervalMining` at runtime — on-chain state is preserved, no restart needed.

```bash
pnpm --filter portal sandbox:hemi-earn -- mining --seconds 6   # a block every 6s
pnpm --filter portal sandbox:hemi-earn -- mining --seconds 3   # a block every 3s
pnpm --filter portal sandbox:hemi-earn -- mining --seconds 0   # back to instant
```

## Relayer

The production Hemi Earn keeper handles two flows that a local sandbox has no equivalent for:

1. **Cooldown auto-claim.** Watches the Agent for `UnstakeRequested` events and calls `claimUnstake(requestId)` once the on-chain `claimableAt` matures. Without it, redeems that fall on the cooldown branch stall at `COOLDOWN_MATURE` and the portal's step 2 never fires.
2. **Cancel bridge.** Watches the Router for `CancellationRequested` events (fired by the portal's Cancel CTA mid-cooldown) and immediately calls `Agent.cancel(requestId)` to bridge the intent cross-chain. One-shot per event: if the on-chain cancel reverts, the entry is dropped and the user re-triggers from the UI.

It's a **foreground daemon** — run it in its own terminal alongside the portal and stop it with `Ctrl+C`. Uses the on-chain block timestamp (not `Date.now()`) so `evm_increaseTime` in tests takes effect on the maturity check.

It watches the production Router and Agent addresses, where `setup` puts the mocks.

By default the relayer backfills from the first block after the fork, so unstake requests and cancellations emitted **before** you started it are still picked up. It doesn't go further back: the Router's production history holds real cancellations the sandbox Agent knows nothing about. Pass `--from-block N` to start elsewhere.

```bash
# Default poll (1s)
pnpm --filter portal sandbox:hemi-earn -- relayer

# Point at a different fork URL
pnpm --filter portal sandbox:hemi-earn -- relayer \
  --fork-url http://127.0.0.1:8547

# Observe UnstakeRequested but skip the claim — exercises the portal's
# "Claim from vault" manual escape-hatch CTA (simulates keeper offline).
pnpm --filter portal sandbox:hemi-earn -- relayer \
  --disable-autoclaim
```

## Failure simulation

`PreviewableGatewayMock` (aliased at the Vetro gateway production address by `setup`) exposes revert-mode toggles that let a deposit or a redeem fail deterministically on the Agent side. Combined with the [`relayer`](#relayer) subcommand, this is what makes the REMOTE_FAILED UI (Retry / "Return share tokens" / cancel bridge CTAs) end-to-end testable locally without any external infra.

Each mode maps to a distinct revert shape that the portal's `failureReason` decoder classifies into a category, which in turn decides which CTAs render:

| `--mode`   | Revert shape                          | Portal category | CTAs shown                    |
| ---------- | ------------------------------------- | --------------- | ----------------------------- |
| `slippage` | `Error("insufficient output amount")` | `slippage`      | "Return share tokens" only    |
| `fee`      | `InsufficientFee(1e15, 5e14)`         | `gas`           | Retry + "Return share tokens" |
| `unknown`  | `Error("boom")`                       | `unknown`       | Retry + "Return share tokens" |
| `on`       | legacy bool `revert("...failed")`     | `unknown`       | Retry + "Return share tokens" |
| `off`      | clears both legacy bool and mode      | —               | request proceeds normally     |

```bash
# Read the current state without changing anything
pnpm --filter portal sandbox:hemi-earn -- fail-gateway --status

# Make the next redeem revert with a slippage-shaped error
pnpm --filter portal sandbox:hemi-earn -- fail-gateway --kind redeem --mode slippage

# Make the next deposit revert with an InsufficientFee custom error
pnpm --filter portal sandbox:hemi-earn -- fail-gateway --kind deposit --mode fee

# Reset both sides so operations succeed again
pnpm --filter portal sandbox:hemi-earn -- fail-gateway --kind deposit --mode off
pnpm --filter portal sandbox:hemi-earn -- fail-gateway --kind redeem --mode off
```

## Keeper actions

The production keeper can resolve a REMOTE_FAILED request (or a mid-cooldown redeem) before the user clicks the recovery CTA in the portal — the "keeper wins the race" path. When that happens on-chain, `Agent.failedRequests[id].tokenIn` (or `Agent.unstakeRequests[id].share`) goes to zero and the portal must hide its recovery CTAs on the next refetch. The `keeper` subcommand fires those Agent-side actions manually so that branch of the UI is testable end-to-end.

Two actions, one dispatch:

- `--action cancel` — pre-flight probes `failedRequests` then `unstakeRequests` (matches the production `Agent.cancel` order) and picks the branch automatically. Errors out with a diagnostic if the request is in neither map.
- `--action retry` — pre-flight requires the request to be in `failedRequests`; post-flight re-reads and reports whether the entry cleared (success) or is still populated (underlying failure still active — clear it via `fail-gateway --kind <deposit|redeem> --mode off` first).

Signer is the default anvil `#0`, which the sandbox `setup` registers as a keeper on the `ToggleableAgent`.

```bash
# Cancel a stuck REMOTE_FAILED request (failed branch — after fail-gateway + submit)
pnpm --filter portal sandbox:hemi-earn -- keeper \
  --action cancel \
  --request-id 42

# Cancel a redeem mid-cooldown (unstake branch — before the relayer autoclaim fires)
pnpm --filter portal sandbox:hemi-earn -- keeper \
  --action cancel \
  --request-id 43

# Retry a REMOTE_FAILED redeem after clearing the failure mode
pnpm --filter portal sandbox:hemi-earn -- keeper \
  --action retry \
  --request-id 44
```

## Mock contracts

`contracts/` holds the Solidity sources of the mocks used by the sandbox; `artifacts/` holds their pre-compiled JSON (bytecode + ABI). See [`contracts/README.md`](./contracts/README.md) for what each mock does and how to refresh them when they change upstream.

## Why the nested `package.json`

It pins the Node floor these scripts need (`>=24`, which is what runs the `.ts` files directly) and keeps the folder a package boundary of its own. The `tsconfig.json` next to it does the same for typechecking: the portal excludes `scripts/hemi-earn/**/*`, so these files are checked against `@tsconfig/node24` instead of the app's browser config.
