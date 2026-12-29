import binanceWallet from '@binance/w3w-rainbow-connector-v2'
import { connectorsForWallets } from '@rainbow-me/rainbowkit'
import {
  coinbaseWallet,
  metaMaskWallet,
  okxWallet,
  phantomWallet,
  rabbyWallet,
  tokenPocketWallet,
  walletConnectWallet,
} from '@rainbow-me/rainbowkit/wallets'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { featureFlags } from 'app/featureFlags'
import { allEvmNetworks } from 'networks'
import { isMobile } from 'react-device-detect'
import { deferConnector } from 'utils/deferConnector'
import { buildTransports } from 'utils/transport'
import { WagmiProvider, createConfig } from 'wagmi'
import { safe, walletConnect } from 'wagmi/connectors'

type Props = {
  children: React.ReactNode
}

const queryClient = new QueryClient()

const appName = 'Hemi Portal'
const projectId =
  import.meta.env.VITE_WALLET_CONNECT_PROJECT_ID || 'YOUR_PROJECT_ID'

// Disable Coinbase telemetry.
// Coinbase injects its telemetry client as an inline script, which is blocked
// by the app's nonce-based Content Security Policy.
coinbaseWallet.preference = {
  options: 'all',
  telemetry: false,
}

// All wallets to show in the UI
const configuredWallets = [
  metaMaskWallet,
  binanceWallet,
  walletConnectWallet,
  okxWallet,
  rabbyWallet,
  coinbaseWallet,
  phantomWallet,
  tokenPocketWallet,
]

// Exclude wallets that work better with EIP-6963 auto-discovery:
// - metaMaskWallet: metaMaskSDK conflicts with EIP-6963, let wagmi auto-discover
// - rabbyWallet: works better with native EIP-6963 injected connector
// - phantomWallet: works better with native EIP-6963 injected connector
// - This does not apply to mobile, as wallets there usually need to be explicitly selected
// WalletConnect is registered through wagmi below. RainbowKit's version also
// adds a connector with Reown's modal, which sends analytics on page load.
const walletsForConnectors = [
  binanceWallet,
  okxWallet,
  coinbaseWallet,
  tokenPocketWallet,
]

const availableWallets = (
  isMobile
    ? configuredWallets.filter(wallet => wallet !== walletConnectWallet)
    : walletsForConnectors
).filter(function (wallet) {
  if (wallet === okxWallet) {
    return typeof window !== 'undefined' && !!window.okxwallet
  }
  if (wallet === tokenPocketWallet) {
    return wallet({ projectId }).installed === true
  }
  return true
})

const connectors = connectorsForWallets(
  [
    {
      groupName: 'Wallets',
      wallets: availableWallets,
    },
  ],
  {
    appName,
    projectId,
    walletConnectParameters: { telemetryEnabled: false },
  },
)

const allEvmNetworksWalletConfig = createConfig({
  chains: allEvmNetworks,
  connectors: [
    ...(featureFlags.enableSafeWallet ? [safe()] : []),
    deferConnector(() =>
      walletConnect({
        projectId,
        showQrModal: false,
        telemetryEnabled: false,
      }),
    ),
    ...connectors.map(connector => deferConnector(() => connector)),
  ],
  transports: buildTransports(allEvmNetworks),
})

export const allWalletConnectors = configuredWallets.map(wallet =>
  wallet({ appName, projectId }),
)

export const EvmWalletContext = ({ children }: Props) => (
  <WagmiProvider config={allEvmNetworksWalletConfig}>
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  </WagmiProvider>
)
