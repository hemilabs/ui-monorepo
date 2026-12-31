# btc-wallet

React hooks to connect a Bitcoin browser wallet and use it, in the style of wagmi: connect, read the account, network and balance, switch networks and send bitcoin. The portal uses it for Bitcoin tunneling.

UniSat and OKX Wallet are supported.

## Setup

Wrap the app in `BtcWalletProvider`, inside a react-query `QueryClientProvider`:

```tsx
import { bitcoinMainnet } from 'btc-wallet/chains'
import { okx } from 'btc-wallet/connectors/okx'
import { unisat } from 'btc-wallet/connectors/unisat'
import { BtcWalletProvider } from 'btc-wallet/context/btcWalletContext'

const config = { chains: [bitcoinMainnet], connectors: [unisat, okx] }

export const Providers = ({ children }: { children: React.ReactNode }) => (
  <BtcWalletProvider config={config}>{children}</BtcWalletProvider>
)
```

`chains` accepts `bitcoinMainnet` and `bitcoinTestnet`. `react` and `@tanstack/react-query` are peer dependencies. In the browser, the app must polyfill the global `Buffer`.

## Exports

The package has no root entry point, so import each module by its path.

### Chains and connectors

- `btc-wallet/chains`: `bitcoinMainnet` (id `livenet`), `bitcoinTestnet` (id `testnet`), `bitcoinChains` with both, and the `BtcChain` type, a viem `Chain` whose `id` is the network name.
- `btc-wallet/connectors/unisat`, `btc-wallet/connectors/okx`: the `unisat` and `okx` connector groups, each with a `name`, store `downloadUrls` and the `wallet` itself.
- `btc-wallet/connectors/types`: `WalletConnector` and `ConnectorGroup`, the shape a new wallet must implement.

### Hooks

- `useAccount()`: `address`, `addresses`, `chainId`, `chain` (only when it is one of the configured chains), the `connector`, and the connection `status` with its `isConnected`, `isConnecting`, `isDisconnected` and `isReconnecting` flags.
- `useAccountEffect({ onConnect, onDisconnect })`: runs the callbacks when a wallet connects or disconnects.
- `useBalance({ enabled })`: `balance` (`{ confirmed, unconfirmed, total }` in satoshis), its `queryKey` and the rest of the react-query result.
- `useConnect()`: `connect(connector)`, which prompts the wallet. It takes the group's `wallet` (e.g. `unisat.wallet`), not the group.
- `useDisconnect()`: `disconnect()`.
- `useSwitchChain()`: `switchChain({ chainId })` and its `status`. It throws when not connected or when the chain is not configured, and does nothing when already on it.
- `useConfig()`: the `config` given to the provider.

Each hook lives in `btc-wallet/hooks/<name>`.

### Other modules

- `btc-wallet/unisat`: the wallet types (`Account`, `Balance`, `BtcSupportedNetworks`, `Satoshis`, `BtcTransaction`) and the injected `Unisat` provider API.
- `btc-wallet/types`: `ConnectionStatus`.
- `btc-wallet/utils/chains`: `isChainSupported(chain)` and `isChainIdSupported(chainId)`.
- `btc-wallet/utils/hash`: `isBtcTxHash(value)`, which checks for a 64 character hex transaction hash.

## Things to know

- **The connection isn't kept across reloads.** Users have to connect again.
- **Not every wallet can switch networks.** Check the connector's `supportsSwitchNetwork` before offering it. OKX doesn't support it.
