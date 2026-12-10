# Portal

The Portal is a Web3 app that allows users to interact with Hemi, an L2 that integrates Ethereum with Bitcoin. Users can tunnel their assets from EVM chains to Hemi, and viceversa, as well as participate in other activities.

## Structure

The Portal is a Vite app. `main.tsx` is the entry, the react-router route table is plain data in [utils/routes.ts](./utils/routes.ts) that `app.tsx` at the root turns into the `<Route>` tree (and the sitemap is derived from), and the build produces a static bundle served by the Cloudflare Worker.

Some relevant folders are:

- [/app](./app/) folder, which holds the pages and their co-located private folders, including `_components`, `_context`, `_fetchers`, `_hooks`, `_types` and `_utils`. The `[locale]` folder name is historical and does not drive routing; `utils/routes.ts` does.
- [/components](./components/) folder, which contains reusable components to the entire app that are not tied to a specific page.
- [/hooks](./hooks/) folder, which contains reusable hooks to the entire app that are not tied to a specific page.
- [/messages/](./messages/) folder, which contain a file per locale with all the translated resources.
- [/public](./public/) folder, which is served verbatim at the site root.
- [worker/index.ts](./worker/index.ts), the Cloudflare Worker that serves the built assets, sets the security headers on every response, and stamps a meta tag telling the app whether the visitor is in a country Hemi Earn cannot serve.
- [/test](./test/) folder, which contains tests for different portal files, including unit tests for plain TypeScript functions and integration tests for components.
- [/types](./types/) folder, which contains many reusable Typescript types across the entire app
- [/utils](./utils/) folder, which contains most of the logic that is not tied to UI.

## Wallet action errors

Wallet cancellations (viem's `UserRejectedRequestError` or provider code `4001`)
stay silent and allow retry. Other connection, chain-change, boost-unstake and
Bitcoin tunnel action failures show `common.unexpected-error` beside the action
and are reported to Sentry. Each new attempt clears the message.
Boost-unstake receipt RPC failures follow the same error path; on-chain reverts
only mark the transaction step as failed.
Successful unstake receipts stay confirmed when balance caches are empty;
optimistic updates skip missing data and both balances are invalidated to refetch.
Pre-send unstake validation failures keep the form editable and rely on refetched
balances for feedback. Pre-send RPC failures show the error under the form's submit
button without switching to the operation step.

An unsent Bitcoin confirmation or challenge stays ready for chain-status polling
after a cancellation or RPC failure. Only the open drawer's step shows the failed
attempt; terminal transaction-failure statuses are not stored for unsent actions.
If polling advances an operation while its wallet prompt is open, a later
cancellation or send error preserves that newer status.
Stale confirmation results, including late wallet transaction hashes, never
overwrite a completed deposit.
Receipt-wait errors likewise leave already completed deposits unchanged.
Bitcoin deposit, withdrawal, confirmation and challenge send failures are reported
by their mutation hooks, even if the page or retry drawer closes while a wallet
request is pending.
Successful Bitcoin deposit confirmations refresh the hemiBTC balance on Hemi,
including when the precheck finds the deposit already completed.

## Setup

Follow the steps in the [main README](../README.md). No extra actions are needed.

### Configuration and Environment variables

The environment variables are defined in the `.env` file at the root of the project.
The prefix `VITE_` is required: Vite only exposes variables carrying it to the browser, and inlines them at build time. A few variables can be set locally (in a `.env.local`), in addition to the ones already defined in the `.env`.

> If you have a `.env.local` from before the Vite migration, rename its keys from `NEXT_PUBLIC_` to `VITE_`. It is gitignored, so the rename does not reach it on its own, and a stale key is read as `undefined` without any warning.

This is the list of all variables that can be configured:

```sh
# Build metadata shown in the Help menu. Vite derives these from Workers Builds or local Git; use these variables to override it.
VITE_BUILD_BRANCH=<branch-name>
VITE_BUILD_VERSION=<commit-sha>
# Use this variables to override RPC urls per chain. In order to join multiple RPC urls, join them with the "+" character.
# For example VITE_CUSTOM_RPC_URL_SEPOLIA="https://rpc1.testnet.com/rpc+https://rpc2.testnet.com/rpc"
VITE_CUSTOM_RPC_URL_HEMI_MAINNET=<urls>
VITE_CUSTOM_RPC_URL_HEMI_SEPOLIA=<urls>
VITE_CUSTOM_RPC_URL_MAINNET=<urls>
VITE_CUSTOM_RPC_URL_SEPOLIA=<urls>
# enable logging on web workers
VITE_WORKERS_DEBUG_ENABLE=<true|false>
# These env variables are required for Enabling Analytics
VITE_ENABLE_ANALYTICS=<true|false> # Enable Analytics with Umami
VITE_ANALYTICS_URL=<url> # Umami analytics URL
VITE_ANALYTICS_WEBSITE_ID=<string> # Umami website ID
# These env variables are required for enabling the following features
VITE_DISABLE_HEMI_EARN_DEPOSITS=<true|false> # Pause new Hemi Earn deposits. Unset means deposits are open
VITE_ENABLE_HEMI_EARN_PAGE=<true|false> # Enable the Hemi Earn page
VITE_ENABLE_HEMI_STAKE_AUTO_RELOCK=<true|false> # Enable auto-relock on Hemi Stake. Keep it off until the veHEMI contract supports it
VITE_ENABLE_HEMI_STAKE_CALCULATOR=<true|false> # Enable the Hemi Stake calculator
VITE_ENABLE_SAFE_WALLET=<true|false> # Enable the Safe connector, needed to run the Portal as a Safe App
VITE_ENABLE_STAKE_GOVERNANCE_TESTNET=<true|false> # Enable stake governance on Testnet, for local development
VITE_ENABLE_STAKE_TESTNET=<true|false> # Enable Stake campaign on Testnet, for local development
# Bitcoin configuring
VITE_BITCOIN_PAST_VAULTS_MAINNET=1,2 # Comma-separated list of past vault indexes. Do not include the active ones.
VITE_BITCOIN_PAST_VAULTS_SEPOLIA=1,2,3 # Comma-separated list of past vault indexes. Do not include the active ones.
VITE_DEFAULT_BITCOIN_VAULT_MAINNET=3 # Vault index to use for bitcoin in hemi mainnet, when the deposit and withdrawal ones are not set. Defaults to 0
VITE_DEFAULT_BITCOIN_VAULT_SEPOLIA=4 # Vault index to use for bitcoin in hemi sepolia, when the deposit and withdrawal ones are not set. Defaults to 0
VITE_DEFAULT_BITCOIN_DEPOSIT_VAULT_MAINNET=5 # Vault index to deposit bitcoin in hemi mainnet. Defaults to VITE_DEFAULT_BITCOIN_VAULT_MAINNET
VITE_DEFAULT_BITCOIN_DEPOSIT_VAULT_SEPOLIA=6 # Vault index to deposit bitcoin in hemi sepolia. Defaults to VITE_DEFAULT_BITCOIN_VAULT_SEPOLIA
VITE_DEFAULT_BITCOIN_WITHDRAWAL_VAULT_MAINNET=3 # Vault index to withdraw bitcoin from hemi mainnet. Defaults to VITE_DEFAULT_BITCOIN_VAULT_MAINNET
VITE_DEFAULT_BITCOIN_WITHDRAWAL_VAULT_SEPOLIA=4 # Vault index to withdraw bitcoin from hemi sepolia. Defaults to VITE_DEFAULT_BITCOIN_VAULT_SEPOLIA
VITE_BTC_INPUTS_SIZE=105 # Assumed size in vbytes of a single transaction input, used to estimate bitcoin fees
VITE_BTC_OUTPUTS_SIZE=25 # Assumed size in vbytes of a single transaction output, used to estimate bitcoin fees
# Backend API URL
VITE_PORTAL_API_URL=<url> # To get the token prices, user points, TVL and more
VITE_VETRO_API_URL=<url> # Vetro API URL; powers the Hemi Earn page (variable-stake APY, user rewards, transaction history, cost basis and Terms acceptance)
# Use it to enable wallet connect
VITE_WALLET_CONNECT_PROJECT_ID=<wallet-connect-id>
# Sitemap
PORTAL_SITE_URL=<url> # Base URL the sitemap is built from. Read at build time. Without it no sitemap.xml is emitted
# Error reporting with Sentry. The unprefixed ones are read at build time and never reach the browser
SENTRY_AUTH_TOKEN=<token> # Authorizes the source map upload
SENTRY_ENVIRONMENT=<string> # Environment the release is deployed to. Together with VITE_SENTRY_RELEASE it is what names the release
SENTRY_ORG=<string> # Sentry organization slug
SENTRY_PROJECT=<string> # Sentry project slug
VITE_SENTRY_DSN=<dsn> # Sentry DSN. Also what enables the build-time plugin
VITE_SENTRY_FILTER_KEY_ID=<string> # Application key used to tell first-party frames from third-party ones. The filtering is skipped when it does not reach the build
VITE_SENTRY_RELEASE=<string> # Release name, in the "portal@yyyymmdd_sequence" format. Envelopes not matching it are rewritten
VITE_TRACES_SAMPLE_RATE=<number> # Ratio of transactions sampled for tracing. Ignored when not a number
```

See [Environment Variables](./Environment%20Variables.md) to ensure changes to the list above are done properly.

## Running locally

Use the following command:

```sh
pnpm dev
```

## Testing

Run tests with the following command:

```sh
pnpm test
```

This runs the unit tests (`*.test.ts`, in Node) and the integration tests (`*.test.tsx`, in Chromium). To run only one of them, use `pnpm test:unit` or `pnpm test:integration`. Before it runs, `test:integration` installs Chromium with Playwright.

The end-to-end tests in [/e2e](./e2e/) run separately with `pnpm test:e2e`. They start an Anvil fork of Hemi mainnet on port 8547, fund Anvil's first test account with HEMI, and load the portal with [`@hemilabs/mock-wallet`](https://github.com/hemilabs/mock-wallet), which connects and signs as that account with no popup. Calls to the portal API are stubbed. To fork from another RPC, set `HEMI_FORK_URL`.

## Local sandbox for Hemi Earn

To test the Hemi Earn UI end-to-end against a controlled Anvil fork, see [`scripts/hemi-earn/README.md`](./scripts/hemi-earn/README.md). The sandbox deploys the required mocks and funds a test account so the UI can be exercised without external tooling.

## Building and Deployment

Run the following command:

```sh
pnpm build
```

This emits the static assets and, alongside them, the Worker that serves those assets and sets the security headers on every response. Both are deployed to Cloudflare through its Git integration.

`pnpm dev` serves the same headers, minus `upgrade-insecure-requests`: it rewrites every request to https, which the dev server does not speak. To exercise the production set, build first and then:

```sh
pnpm exec wrangler dev
```

The build is what points wrangler at the directory holding the assets, so the commands that serve or deploy them need it. Without `dist/` they fail with a complaint about a missing `directory` property. `wrangler types` runs either way.

The Storybook is deployed to Cloudflare as a separate Worker, `hemi-portal-storybook`, configured in `wrangler.storybook.jsonc`. Build and deploy it with:

```sh
pnpm storybook:build
pnpm exec wrangler deploy -c wrangler.storybook.jsonc
```
