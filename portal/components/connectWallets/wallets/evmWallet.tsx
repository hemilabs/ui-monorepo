import { ConnectedEvmAccount } from 'components/connectedWallet/connectedAccount'
import { FiatBalance } from 'components/fiatBalance'
import { useAllWallets } from 'hooks/useAllWallets'
import { useChainIsSupported } from 'hooks/useChainIsSupported'
import { useHemi } from 'hooks/useHemi'
import { useCallback, useEffect, useState } from 'react'
import Skeleton from 'react-loading-skeleton'
import { useTranslations } from 'use-intl'
import { isWalletSdkStarting } from 'utils/deferConnector'
import { getNativeToken } from 'utils/nativeToken'
import { walletIsConnected } from 'utils/wallet'
import {
  useAccount as useEvmAccount,
  useConnect,
  useDisconnect as useEvmDisconnect,
} from 'wagmi'

import { Box } from '../box'
import { ConnectWalletAccordion } from '../connectWalletAccordion'
import { DisconnectWallet } from '../disconnectWallet'
import { EthLogo } from '../ethLogo'
import { EvmWalletLogo } from '../evmWalletLogo'
import {
  getEvmWalletState,
  useEvmWalletConnect,
} from '../hooks/useEvmWalletConnect'
import { WalletQRCodeView } from '../walletQRCodeView'

const STALE_CONNECTING_MS = 10_000
const STALE_SDK_STARTING_MS = 60_000

type Props = {
  isOpen: boolean
  onToggle: VoidFunction
}

export const EvmWallet = function ({ isOpen, onToggle }: Props) {
  const { chain, chainId, connector, status } = useEvmAccount()
  const t = useTranslations('connect-wallets')
  const { evmWallets } = useAllWallets()
  const chainSupported = useChainIsSupported(chainId)
  const hemi = useHemi()
  const { disconnect } = useEvmDisconnect()
  const { connectors, reset: resetConnect } = useConnect()
  const { handleConnect } = useEvmWalletConnect()

  // Whether the pending connection is driven by the WalletConnect QR code view.
  // While it is, the accordion (and its QR view) must stay mounted and the
  // stale-connecting timeout must not fire, since the user needs time to scan.
  const [isConnectingWithQrCode, setIsConnectingWithQrCode] = useState(false)
  const [startingConnectors, setStartingConnectors] = useState<Set<string>>(
    () => new Set(),
  )

  useEffect(
    function watchConnectorStartup() {
      function onMessage(message: { type: string; uid: string }) {
        if (
          message.type !== 'wallet_sdk_starting' &&
          message.type !== 'wallet_sdk_ready'
        ) {
          return
        }
        setStartingConnectors(function (current) {
          const next = new Set(current)
          if (message.type === 'wallet_sdk_starting') {
            next.add(message.uid)
          } else {
            next.delete(message.uid)
          }
          return next
        })
      }

      connectors.forEach(walletConnector =>
        walletConnector.emitter.on('message', onMessage),
      )
      setStartingConnectors(
        new Set(
          connectors
            .filter(walletConnector => isWalletSdkStarting(walletConnector.uid))
            .map(walletConnector => walletConnector.uid),
        ),
      )
      return function cleanup() {
        connectors.forEach(walletConnector =>
          walletConnector.emitter.off('message', onMessage),
        )
      }
    },
    [connectors],
  )

  const onConnect = useCallback(
    async function (wallet: Parameters<typeof handleConnect>[0]) {
      const showDetailView = await handleConnect(wallet)
      if (showDetailView !== false) {
        setIsConnectingWithQrCode(true)
      }
      return showDetailView
    },
    [handleConnect],
  )

  // Keep the QR-connecting flag honest: clear it as soon as the connection is
  // no longer pending (connected, or the user left/the pairing expired), rather
  // than waiting for the next connection attempt.
  useEffect(
    function resetQrConnectingOnceSettled() {
      if (status !== 'connecting') {
        setIsConnectingWithQrCode(false)
      }
    },
    [status],
  )

  // Disconnect the specific connector that is currently connected
  // This ensures proper cleanup and allows reconnecting the same wallet
  const disconnectWallet = useCallback(
    () => disconnect({ connector }),
    [connector, disconnect],
  )

  useEffect(
    function abortConnectingAfterTimeout() {
      if (status !== 'connecting') {
        return undefined
      }
      if (isConnectingWithQrCode && startingConnectors.size === 0) {
        return undefined
      }
      const id = window.setTimeout(
        function () {
          if (startingConnectors.size > 0) {
            connectors
              .filter(walletConnector =>
                startingConnectors.has(walletConnector.uid),
              )
              .forEach(walletConnector =>
                disconnect({ connector: walletConnector }),
              )
          } else {
            disconnectWallet()
          }
          resetConnect()
        },
        startingConnectors.size > 0
          ? STALE_SDK_STARTING_MS
          : STALE_CONNECTING_MS,
      )
      return function clearConnectingAbortTimer() {
        window.clearTimeout(id)
      }
    },
    [
      disconnectWallet,
      disconnect,
      connectors,
      isConnectingWithQrCode,
      resetConnect,
      startingConnectors,
      status,
    ],
  )

  if (walletIsConnected(status)) {
    const balanceChainId = chainSupported && chain ? chain.id : hemi.id
    return (
      <Box
        topContent={
          <>
            <ConnectedEvmAccount />
            <DisconnectWallet disconnect={disconnectWallet} />
          </>
        }
      >
        <div className="flex items-end gap-x-1 p-2 text-4xl font-semibold text-neutral-950 md:p-4">
          <span>$</span>
          <FiatBalance token={getNativeToken(balanceChainId)} />
        </div>
      </Box>
    )
  }

  if (status === 'connecting' && !isConnectingWithQrCode) {
    return <Skeleton className="h-16 w-full rounded-lg" />
  }

  return (
    <ConnectWalletAccordion
      event="evm connect"
      getWalletState={getEvmWalletState}
      icon={<EthLogo />}
      isOpen={isOpen}
      onConnect={onConnect}
      onToggle={onToggle}
      renderDetailView={(wallet, onBack) => (
        <WalletQRCodeView onBack={onBack} wallet={wallet} />
      )}
      renderLogo={wallet => (
        <EvmWalletLogo className="size-14" walletName={wallet.name} />
      )}
      text={t('connect-evm-wallet')}
      wallets={evmWallets}
    />
  )
}
