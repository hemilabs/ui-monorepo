# Portal API

The API serves data for the Hemi Portal and the Hemi website.

## Conventions

- All endpoints are `GET`. Paths are strict: `/tvl/` and `/TVL` return `404`.
- Errors are JSON: `{ "error": "Bad Request" }`, `{ "error": "Not Found" }`,
  `{ "error": "Bad Gateway" }` or `{ "error": "Internal Server Error" }`.
  Any endpoint can return `500`.
- Raw `uint256` values are decimal strings in the token's smallest unit unless
  the endpoint says otherwise.
- `period` is one of `1w`, `1m`, `3m`, `6m`, or `1y`. Any other value returns
  `400`.
- `chainId` is a Hemi chain (`43111` or `743111`) or an Ethereum chain (`1` or
  `11155111`), as each endpoint says. A malformed chain id returns `400`; a
  chain id that the endpoint does not support returns `404`.
- Addresses match `0x[0-9a-fA-F]{40}`. A malformed address returns `400`.
- Endpoints with a maximum age send `Cache-Control: max-age=<seconds>`.
- When an upstream fails, `/circulating`, `/hemi-stake`,
  `/hemi-stake/rewards/:period`, `/prices`, `/price-history/:symbol/:period`,
  `/supply-history/:period` and `/tvl` return their last successful response,
  if there is one.

## Data endpoints

### `GET /btc-vaults/:chainId`

Hemi chain. Returns the Bitcoin chain heights, the tunnel status and the BTC
vaults. `balanceSats` and `pendingWithdrawalAmountSat` are in satoshis. Maximum
age: 60 seconds.

```json
{
  "bitcoinChainData": {
    "bitcoin": { "height": 901676 },
    "bitcoinKit": {
      "bits": 386021892,
      "blockHash": "0x0000000000000000000107cb02a6c19084b54a1d0e8504d3a96d8fdd10d2f62b",
      "height": 901674,
      "merkleRoot": "0x05c2f62905f83beeb75131a245c1851705814d09165fdac50b74e0e4814607b2",
      "nonce": 1816880925,
      "previousBlockHash": "0x00000000000000000000a30d9d5025c11b17b2c44b176de0e284c84f59dacebb",
      "timestamp": 1750196887,
      "version": 536944640
    }
  },
  "isTestnet": false,
  "tunnelManagerData": { "withdrawalsPaused": false },
  "vaultsData": [
    {
      "balanceSats": 0,
      "bitcoinCustodyAddress": "18AVmm853HVhibPHMc3JRLXMynzKAbj6Po",
      "pendingWithdrawalAmountSat": 0,
      "pendingWithdrawalCount": 0,
      "status": 5,
      "vaultAddress": "0x3DA10b74Bd339E69C1De9408020ce640B012e8cc"
    }
  ]
}
```

### `GET /circulating`

Returns the HEMI circulating supply as plain text, in HEMI with 18 decimals.
The balances come from the newest day that every chain of the
[hemi-supply-indexer](../subgraphs/hemi-supply-indexer) has reached. Returns
`502` if the indexer fails or is unset. Maximum age: 5 minutes.

```text
555000000.000000000000000000
```

### `GET /hemi-stake`

Returns the global veHEMI staking stats on Hemi mainnet. `averageLock` is in
seconds. `totalStaked` is in HEMI's smallest unit. `locksCount` is the number
of open positions, and `walletsStaking` is the number of wallets with at least
one position. Returns `502` if the subgraph request fails. Maximum age:
5 minutes.

```json
{
  "averageLock": 63072000,
  "locksCount": 15473,
  "totalStaked": "1488392826436605230000147341",
  "walletsStaking": 13663
}
```

### `GET /hemi-stake/rewards/:period`

Valid `period`. Returns the veHEMI rewards funded per epoch and reward token on
Hemi mainnet. `priceUsd` is nullable. `timestamp` is Unix seconds. The response
can start with the rounds paid before hemiStake: these rows have a
`preHemiStake` object and a `null` `claimed`; read their date from `timestamp`,
not from `epoch`. Maximum age: 5 minutes.

```json
[
  {
    "epoch": 3402,
    "rewards": [
      {
        "claimed": "1271445882233261269051719",
        "funded": "5772666660000000000000000",
        "priceUsd": "0.00683108945841876",
        "swept": false,
        "token": {
          "address": "0x99e3dE3817F6081B2568208337ef83295b7f591D",
          "chainId": 43111
        }
      }
    ],
    "settled": true,
    "timestamp": 1789841880
  }
]
```

### `GET /net-stats`

Returns the Hemi network stats of the [Hemi website](https://hemi.xyz).
`timestamp` is milliseconds. Maximum age: 60 minutes.

```json
{
  "btc-transactions": "7310797",
  "latest-keystone": "2774674",
  "timestamp": 1759162804799
}
```

### `GET /prices`

Returns the latest token prices in USD, keyed by symbol. A price is `null`
when it is not available. `time` is when the prices were last updated.
Maximum age: 60 seconds.

```json
{
  "prices": {
    "BTC": "94514.79193898945",
    "WBTC": "95797.80677773379"
  },
  "time": "2025-02-17T23:12:35.803Z"
}
```

### `GET /price-history/:symbol/:period`

Known symbol and valid `period`. Returns the daily USD price for the period,
ending yesterday. A day with no quote is omitted. The known symbols are `BTC`,
`FRXUSD`, `HEMI`, `USDC`, and `USDT`. Returns `400` for a malformed symbol and
`404` for an unknown symbol. Maximum age: 5 minutes.

```json
[
  { "date": "2026-09-04", "priceUsd": "0.00683108945841876" },
  { "date": "2026-09-05", "priceUsd": "0.00691240312857104" }
]
```

### `GET /supply-history/:period`

Valid `period`. Returns the daily HEMI supply for the period, ending yesterday.
`circulating`, `staked`, and `nonCirculating` add up to `totalSupply`.
`priceUsd` is nullable. A day that not every chain has reached is omitted.
Returns `502` if the indexer fails or is unset. Maximum age: 60 minutes.

```json
[
  {
    "circulating": "1052500000000000000000000000",
    "date": "2026-09-10",
    "nonCirculating": "7459107944000000000000000000",
    "priceUsd": "0.00683108945841876",
    "staked": "1488392056000000000000000000",
    "totalSupply": "10000000000000000000000000000"
  }
]
```

### `GET /tvl`

Returns the TVL on Hemi, in USD. Maximum age: 12 hours.

```json
{ "tvl": 808500187.3738999 }
```

## Subgraph endpoints

These endpoints return data of the Tunnel and of staking. They return `502`
if the subgraph request fails. Endpoints that accept `fromBlock`, `limit`, and
`skip` query parameters return `400` when one of them is not an integer.

### `GET /subgraphs/:chainId/deposits/meta`

Ethereum chain. Returns the last block that the deposits subgraph indexed.

```json
{ "number": 25189339 }
```

### `GET /subgraphs/:chainId/withdrawals/meta`

Hemi chain. Returns the last block that the withdrawals subgraph indexed.

```json
{ "number": 4504196 }
```

### `GET /subgraphs/:chainId/deposits/:address`

Ethereum chain and well-formed address. Returns the EVM deposits into Hemi of
the address. Accepts `fromBlock`, `limit`, and `skip`.

```json
{
  "deposits": [
    {
      "amount": "1000000000000000000",
      "blockNumber": 25189339,
      "direction": 0,
      "from": "0x0000000000000000000000000000000000000001",
      "l1ChainId": 1,
      "l1Token": "0x0000000000000000000000000000000000000000",
      "l2ChainId": 43111,
      "l2Token": "0x0000000000000000000000000000000000000000",
      "timestamp": 1759162804,
      "to": "0x0000000000000000000000000000000000000001",
      "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000001"
    }
  ]
}
```

### `GET /subgraphs/:chainId/deposits/:hash/btc`

Hemi chain. Returns the BTC deposit of the given Bitcoin transaction id.
Returns `404` with `{ "error": "BTC deposit not found" }` if there is none.

```json
{
  "blockNumber": "1234",
  "depositSats": "100000",
  "depositTxId": "0x0000000000000000000000000000000000000000000000000000000000000001",
  "id": "0x0000000000000000000000000000000000000000000000000000000000000001",
  "netSatsAfterFee": "99000",
  "recipient": "0x0000000000000000000000000000000000000001",
  "timestamp": "1759162804",
  "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
  "vault": "0x3DA10b74Bd339E69C1De9408020ce640B012e8cc"
}
```

### `GET /subgraphs/:chainId/hashedWithdrawals/:hash`

Ethereum chain. Returns the prove and claim transaction hashes of the given
hashed withdrawal. Returns `404` with `{ "error": "Withdrawal not found" }` if
there is none.

```json
{
  "claimTxHash": "0x0000000000000000000000000000000000000000000000000000000000000002",
  "id": "0x0000000000000000000000000000000000000000000000000000000000000001",
  "proveTxHash": "0x0000000000000000000000000000000000000000000000000000000000000003"
}
```

### `GET /subgraphs/:chainId/withdrawals/:address/:type`

Hemi chain, well-formed address, and `type` `btc` or `evm`. Another `type`
returns `404`. Returns the withdrawals from Hemi of the address. Accepts
`fromBlock`, `limit`, and `skip`.

```json
{
  "withdrawals": [
    {
      "amount": "1000000000000000000",
      "blockNumber": 4504196,
      "direction": 1,
      "from": "0x0000000000000000000000000000000000000001",
      "l1ChainId": 1,
      "l1Token": "0x0000000000000000000000000000000000000000",
      "l2ChainId": 43111,
      "l2Token": "0x0000000000000000000000000000000000000000",
      "timestamp": 1759162804,
      "to": "0x0000000000000000000000000000000000000001",
      "transactionHash": "0x0000000000000000000000000000000000000000000000000000000000000001"
    }
  ]
}
```

### `GET /subgraphs/:chainId/staked`

Hemi chain. Returns the total staked amount per token. `id` is the token
contract address, and `totalStaked` is in the token's smallest unit. Maximum
age: 30 seconds.

```json
{
  "staked": [
    {
      "id": "0x027a9d301FB747cd972CFB29A63f3BDA551DFc5c",
      "totalStaked": "17616893499688152282458"
    }
  ]
}
```

### `GET /subgraphs/:chainId/locks/:address`

Hemi chain and well-formed address. Returns the veHEMI positions that the
address owns or owned, soonest unlock first. `positions` is `[]` when there
are none.

```json
{ "positions": [] }
```

## Scheduled jobs

- Every 5 minutes, the price job gets the latest token prices and the daily
  price history from [CoinMarketCap](https://coinmarketcap.com/).
- Every minute, the vaults monitor checks the BTC vaults of Hemi mainnet and
  sends the problems it finds to Slack.

## Configuration

Values that are the same in all environments are in `src/config.ts`. Set the
values below in the Cloudflare dashboard, as variables or secrets, for each
environment. `wrangler.jsonc` sets `keep_vars`, so a deploy does not remove
them.

| Variable                       | Value and behavior when unset                                                                                                                                                |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `COIN_MARKET_CAP_API_KEY`      | CoinMarketCap API key (secret); the price job fails if unset.                                                                                                                |
| `ORIGINS`                      | Comma-separated allowed origins, supporting `*` globs, as in `https://*.hemi.xyz`; all requests return `500` if unset. Local: `http://localhost:3000,http://localhost:5173`. |
| `RPC_URL_HEMI`                 | Hemi RPC URL of `/net-stats`; `https://rpc.hemi.network/rpc` if unset.                                                                                                       |
| `SENTRY_DSN`                   | Sentry DSN; reporting is disabled if unset.                                                                                                                                  |
| `SLACK_MENTION`                | Slack user or group to mention in the vaults monitor alerts; no mention if unset.                                                                                            |
| `SLACK_WEBHOOK_URL`            | Slack webhook of the vaults monitor alerts (secret); alerts are only logged if unset.                                                                                        |
| `SUBGRAPH_API_KEY`             | The Graph gateway API key (secret); required for `/hemi-stake` and the subgraph endpoints.                                                                                   |
| `SUBGRAPH_HEMI_SUPPLY_API_KEY` | hemi-supply-indexer Bearer token (secret); no authorization header if unset.                                                                                                 |
| `SUBGRAPH_HEMI_SUPPLY_API_URL` | hemi-supply-indexer GraphQL URL (secret); `/circulating` and `/supply-history/:period` return `502` if unset.                                                                |

## Setup and deployment

Configure a `CACHE_KV` namespace for each environment in `wrangler.jsonc`. The
cache of the endpoints works only on a custom domain, not on `workers.dev`.

From `api/`, copy `.dev.vars.example` to `.dev.vars`, set the local values, and
start the Worker on `http://localhost:8791`:

```sh
pnpm dev
```

To run the scheduled jobs locally, start the Worker with
`pnpm dev --test-scheduled` and call
`http://localhost:8791/__scheduled?cron=*/5+*+*+*+*` (price job) or
`http://localhost:8791/__scheduled?cron=*+*+*+*+*` (vaults monitor).

Until `portal-backend` is replaced, `node scripts/compareWithProd.ts --seed`
compares the local Worker with the production API and writes a report to
`compare-results/`.

Set secrets with `pnpm wrangler secret put <NAME> --env production` and deploy
from `api/`:

```sh
pnpm wrangler deploy --env staging
pnpm wrangler deploy --env production
```
