import { type EvmWalletData } from 'hooks/useAllWallets'
import { useCallback, useEffect, useRef, useState } from 'react'
import { isMobile } from 'react-device-detect'
import { startWalletSdk } from 'utils/deferConnector'
import {
  type Connector,
  useConnect,
  useConnections,
  useDisconnect,
} from 'wagmi'

import { getWalletConnectUri } from '../utils/walletConnect'
import { getWalletDeepLink, hasDeepLinkSupport } from '../utils/walletDeepLinks'

// These are the connector types that require a QR code to connect
// It applies to desktop devices only
const qrCodeConnectorTypes = ['walletConnect', 'binanceWallet']

// walletConnect is a generic connector so we need to handle it differently
// always showing the option to open the website so the user can connect their wallet
const isWalletConnect = (wallet: EvmWalletData) =>
  wallet.connector?.type === 'walletConnect'

function getDesktopWalletState(wallet: EvmWalletData) {
  const hasConnector = !!wallet.connector
  const needsQRCode = wallet.connector?.type
    ? qrCodeConnectorTypes.includes(wallet.connector.type)
    : false

  const canConnect = !isWalletConnect(wallet) && hasConnector && !needsQRCode
  // WalletConnect and other QR-based connectors are connected by scanning a QR
  // code, not by installing anything, so they get their own affordance.
  const showQrCode = isWalletConnect(wallet) || needsQRCode

  return {
    showCheck: canConnect,
    showInstall: !hasConnector && !showQrCode,
    showQrCode,
  }
}

const getMobileWalletState = () => ({
  showCheck: false,
  showInstall: false,
  showQrCode: false,
})

export const getEvmWalletState = (wallet: EvmWalletData) =>
  isMobile ? getMobileWalletState() : getDesktopWalletState(wallet)

function getEvmWalletWithState(wallet: EvmWalletData) {
  const hasConnector = !!wallet.connector
  const needsQRCode = wallet.connector?.type
    ? qrCodeConnectorTypes.includes(wallet.connector.type)
    : false

  const canConnectDirectly = isMobile
    ? true
    : !isWalletConnect(wallet) && hasConnector && !needsQRCode

  return {
    ...wallet,
    canConnectDirectly,
    needsQRCode,
  }
}

export function useEvmWalletConnect() {
  const connections = useConnections()
  const { connectAsync, connectors } = useConnect()
  const { disconnectAsync } = useDisconnect()
  const [isStarting, setIsStarting] = useState(false)
  const isMounted = useRef(false)

  useEffect(function trackMounted() {
    isMounted.current = true
    return function () {
      isMounted.current = false
    }
  }, [])

  // Resolves to false if the user closed the drawer while the SDK was loading
  const startWallet = useCallback(async function (connector: Connector) {
    setIsStarting(true)
    try {
      await startWalletSdk(connector)
    } finally {
      setIsStarting(false)
    }
    return isMounted.current
  }, [])

  // Disconnect all active connections before connecting a new wallet
  // This is necessary because wagmi v2 allows multiple simultaneous connections
  const disconnectAll = useCallback(
    async function () {
      // eslint-disable-next-line no-restricted-syntax -- preserve sequential wallet disconnections
      for (const connection of connections) {
        await disconnectAsync({ connector: connection.connector })
      }
    },
    [connections, disconnectAsync],
  )

  const connectWithDeepLink = useCallback(
    async function (wallet: EvmWalletData) {
      const wcConnector = connectors.find(c => c.id === 'walletConnect')
      if (!wcConnector) {
        return true
      }

      try {
        if (!(await startWallet(wcConnector))) {
          return false
        }
        // Disconnect all existing connections before connecting a new wallet
        await disconnectAll()
        const uri = await getWalletConnectUri(wcConnector, () =>
          connectAsync({ connector: wcConnector }),
        )

        if (uri) {
          const deepLink = getWalletDeepLink(wallet.id)
          if (deepLink) {
            const connectionUrl = `${deepLink}wc?uri=${encodeURIComponent(uri)}`
            window.location.href = connectionUrl
            return false
          }
        }
      } catch {
        return true
      }
      return true
    },
    [connectAsync, connectors, disconnectAll, startWallet],
  )

  // Returns true if detail view (QR code) should be shown
  const handleConnect = useCallback(
    async function (wallet: EvmWalletData) {
      const walletWithState = getEvmWalletWithState(wallet)
      const supportsDeepLink = hasDeepLinkSupport(wallet.id)

      // Desktop or mobile with connector: connect directly
      if (
        walletWithState.canConnectDirectly &&
        wallet.connector &&
        !isWalletConnect(wallet)
      ) {
        if (!(await startWallet(wallet.connector))) {
          return false
        }
        // Disconnect all existing connections before connecting a new wallet
        // This prevents multiple simultaneous connections in wagmi v2
        await disconnectAll()
        await connectAsync({ connector: wallet.connector })
        return false
      }

      // Mobile without connector but with deep link support (TokenPocket, OKX, Phantom)
      if (isMobile && supportsDeepLink && !wallet.connector) {
        return connectWithDeepLink(wallet)
      }

      // For wallets that need QR code (desktop without direct connection)
      // Return true to show the QR code view, which handles
      // starting the WalletConnect session on its own
      return true
    },
    [connectAsync, connectWithDeepLink, disconnectAll, startWallet],
  )

  return {
    handleConnect,
    isStarting,
  }
}
