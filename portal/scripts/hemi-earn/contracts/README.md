# Contracts — source of record for the sandbox mocks

These are the Solidity sources for the mock contracts whose compiled bytecode ships in `../artifacts/*.json`.

## Why they live here

The setup script (`../setup.ts`) aliases these mocks at the production addresses via `anvil_setCode` to reproduce the Hemi Earn end-to-end flow on a single Anvil fork. The artifacts alone are enough to make the sandbox work, but keeping the `.sol` next to them makes it obvious where the bytecode comes from and lets reviewers audit the behavior without hunting for a private repo.

## Refreshing after a change

Since compilation happens outside this repo, keep the `.sol` here in sync with whatever produced `../artifacts/*.json`. When a mock changes:

1. Rebuild upstream (`forge build`) and grab both the updated `.sol` and its `out/<Name>.sol/<Name>.json`.
2. Drop the `.sol` here.
3. Normalize the JSON to `{ abi, bytecode }` (drop `deployedBytecode`, `methodIdentifiers`, `rawMetadata`, `metadata` — keeps the diff small) and drop it into `../artifacts/`.
4. Land both in the same PR so bytecode and source never drift.

## Contract map

| Contract                            | Purpose                                                                                                                                                   |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LabeledERC20Mock.sol`              | ERC20 with `setLabel(name, symbol)` — aliased at hemiBTC's Ethereum peer, whose symbol the portal reads when pricing the treasury's tokens.               |
| `PeggedTokenMock.sol`               | Minimal `IPeggedToken` with a `setGateway` accessor — aliased at `vetBtcProd`.                                                                            |
| `PreviewableGatewayMock.sol`        | Gateway mock + `previewWithdraw(...)`, converting between the collateral's decimals and the pegged token's — aliased at both production gateways.         |
| `CooldownAwareStakingVaultMock.sol` | ERC4626 + `IStakingVault` with cooldown tracking — aliased at `stakingProd`. Setup enables cooldown with a 1-day duration by default.                     |
| `ToggleableRouter.sol`              | RouterMock + non-zero `_quote()` so the UI's fee-display path is exercised. Aliased at the production Router, keeping its storage.                        |
| `ToggleableAgent.sol`               | AgentMock + a `delayed` flag + `processBuffered(id)` — supports relayer-driven tests. Aliased at the production Agent, with the storage of a temp deploy. |
| `TreasuryMock.sol`                  | Minimal Vetro treasury with `whitelistedTokens()` and `tokenConfig(token)` — one behind each gateway, so the portal lists Hemi Earn's assets from it.     |
| `AggregatorV3Mock.sol`              | Chainlink-style oracle (`latestRoundData()`, `decimals()`) — the treasury's price source for hemiBTC, reporting 1 hemiBTC = 1 BTC.                        |
