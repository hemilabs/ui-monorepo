import { useAccount as useBtcAccount } from 'btc-wallet/hooks/useAccount'
import { Button } from 'components/button'
import { WalletMiniIcon } from 'components/icons/walletMiniIcon'
import { useDrawerContext } from 'hooks/useDrawerContext'
import { useUmami } from 'hooks/useUmami'
import { useTranslations } from 'use-intl'
import { formatBtcAddress, formatEvmAddress } from 'utils/format'
import { walletIsConnected } from 'utils/wallet'
import { useAccount as useEvmAccount } from 'wagmi'

import { EvmWalletLogo } from './evmWalletLogo'
import { UnisatLogo } from './unisatLogo'

type WalletConnectionPlacement = 'bottom-bar' | 'header'

const placementClassName: Record<WalletConnectionPlacement, string> = {
  'bottom-bar': 'flex-1',
  'header': 'mr-3 hidden sm:block',
}

export const WalletConnection = function ({
  placement = 'header',
}: {
  placement?: WalletConnectionPlacement
}) {
  const { openDrawer } = useDrawerContext()
  const t = useTranslations()

  const { address: btcAddress, status: btcStatus } = useBtcAccount()
  const { address: evmAddress, connector, status: evmStatus } = useEvmAccount()
  const { track } = useUmami()

  const walletsConnected = []
  if (walletIsConnected(evmStatus)) {
    walletsConnected.push({
      address: evmAddress ? formatEvmAddress(evmAddress) : undefined,
      icon: <EvmWalletLogo className="size-5" walletName={connector?.name} />,
    })
  }
  if (walletIsConnected(btcStatus)) {
    walletsConnected.push({
      address: btcAddress ? formatBtcAddress(btcAddress) : undefined,
      icon: <UnisatLogo className="size-4" />,
    })
  }

  const onConnectWalletsClick = function () {
    openDrawer()
    track?.('connect wallets')
  }

  const buttonVariant =
    walletsConnected.length > 0 ? 'secondary' : ('primary' as const)

  return (
    <div className={placementClassName[placement]}>
      <div className="group flex items-center gap-x-3">
        <Button
          onClick={onConnectWalletsClick}
          size="xSmall"
          variant={buttonVariant}
        >
          {walletsConnected.length === 0 && (
            <>
              <WalletMiniIcon className="opacity-70 transition-opacity duration-200 group-hover:opacity-100 [&>path]:fill-white" />
              <span>{t('common.connect-wallets')}</span>
            </>
          )}
          {walletsConnected.length > 0 && (
            <div className="flex items-center justify-between">
              {walletsConnected.map(({ address, icon }, index) => (
                <div
                  className="flex items-center justify-center rounded-full"
                  key={index}
                >
                  {icon}
                  <span className="ml-1 text-sm">{address}</span>
                  {index < walletsConnected.length - 1 && (
                    <div className="mx-2 h-2.5 w-0.5 rounded-full bg-neutral-200" />
                  )}
                </div>
              ))}
            </div>
          )}
        </Button>
      </div>
    </div>
  )
}
