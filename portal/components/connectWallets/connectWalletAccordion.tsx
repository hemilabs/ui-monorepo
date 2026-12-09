import * as Sentry from '@sentry/react'
import { AnalyticsEvent } from 'app/analyticsEvents'
import { Chevron } from 'components/icons/chevron'
import { OrangeCheckIcon } from 'components/icons/orangeCheckIcon'
import { Tooltip } from 'components/tooltip'
import { UnexpectedError } from 'components/unexpectedError'
import { useUmami } from 'hooks/useUmami'
import { ReactNode, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'use-intl'
import { isUserRejection } from 'utils/isUserRejection'

import { DownloadIcon } from './icons/download'
import { QrcodePlaceholderIcon } from './icons/qrcodePlaceholder'

// Base type for any wallet in the accordion
type WalletItem = {
  downloadUrls?: {
    android?: string
    chrome?: string
    ios?: string
  }
  id: string
  installed: boolean
  name: string
}

// Visual state for a wallet item
export type WalletItemState = {
  showCheck: boolean
  showInstall: boolean
  showQrCode?: boolean
}

type Props<T extends WalletItem> = {
  event: AnalyticsEvent
  getWalletState: (wallet: T) => WalletItemState
  icon: ReactNode
  // Returns boolean or Promise<boolean> indicating if detail view should be shown
  // If not provided or returns true, and renderDetailView exists, detail view is shown
  onConnect: (wallet: T) => boolean | Promise<boolean> | void
  // Optional - if provided, enables detail view (e.g., QR code for EVM)
  renderDetailView?: (wallet: T, onBack: VoidFunction) => ReactNode
  renderLogo: (wallet: T) => ReactNode
  text: string
  wallets: T[]
}

export function ConnectWalletAccordion<T extends WalletItem>({
  event,
  getWalletState,
  icon,
  onConnect,
  renderDetailView,
  renderLogo,
  text,
  wallets,
}: Props<T>) {
  const { track } = useUmami()
  const t = useTranslations('connect-wallets')
  const [isOpen, setIsOpen] = useState(true)
  const [selectedWallet, setSelectedWallet] = useState<T | null>(null)
  const [unexpectedError, setUnexpectedError] = useState(false)
  const detailViewRef = useRef<HTMLDivElement>(null)
  const walletButtonRefs = useRef(new Map<string, HTMLButtonElement>())
  const showDetailView = selectedWallet && renderDetailView
  const isDetailViewOpen = !!showDetailView

  const handleClick = function () {
    track?.(event)
    setIsOpen(!isOpen)
  }

  const handleWalletClick = async function (wallet: T) {
    setUnexpectedError(false)
    try {
      const result = await onConnect(wallet)

      // If onConnect returns true (or void) and renderDetailView exists, show detail view
      // This allows EVM wallets to show QR code after initiating connection
      // If onConnect returns false, don't show detail view (e.g., direct connection succeeded)
      if (renderDetailView && result !== false) {
        setSelectedWallet(wallet)
      }
    } catch (error) {
      if (!isUserRejection(error)) {
        setUnexpectedError(true)
        Sentry.captureException(error)
      }
    }
  }

  const handleBack = function () {
    const openedWallet = selectedWallet
    setSelectedWallet(null)
    if (openedWallet) {
      requestAnimationFrame(function () {
        walletButtonRefs.current.get(openedWallet.id)?.focus()
      })
    }
  }

  useEffect(
    function focusDetailViewBackButton() {
      if (isDetailViewOpen) {
        detailViewRef.current
          ?.querySelector<HTMLButtonElement>('button')
          ?.focus()
      }
    },
    [isDetailViewOpen],
  )

  const sortedWallets = [...wallets].sort(function (a, b) {
    const aState = getWalletState(a)
    const bState = getWalletState(b)

    if (aState.showCheck && !bState.showCheck) {
      return -1
    }
    if (!aState.showCheck && bState.showCheck) {
      return 1
    }

    return 0
  })

  return (
    <div className="rounded-lg bg-white shadow-sm">
      <button
        aria-expanded={isOpen}
        className="group flex w-full cursor-pointer items-center gap-x-2 p-4 hover:bg-connect-wallet-hovered"
        onClick={handleClick}
      >
        {icon}
        <span className="text-base font-medium text-neutral-950">{text}</span>
        <div className="group ml-auto">
          {isOpen ? (
            <Chevron.Bottom className="size-5 group-hover:[&>path]:fill-neutral-950" />
          ) : (
            <Chevron.Right className="size-5 group-hover:[&>path]:fill-neutral-950" />
          )}
        </div>
      </button>

      <div
        className={`h-px border-t border-neutral-300/55 ${
          isOpen ? 'block' : 'hidden'
        }`}
      />
      <div
        className={`overflow-hidden transition-all duration-300 ease-in-out ${
          isOpen ? 'max-h-120' : 'max-h-0'
        }`}
        inert={!isOpen}
      >
        <div
          className={`relative overflow-hidden ${
            showDetailView ? 'md:min-h-120' : ''
          }`}
        >
          <div
            className={`p-3 transition-transform duration-300 ${
              showDetailView ? '-translate-x-full' : 'translate-x-0'
            }`}
            inert={isDetailViewOpen}
          >
            <h4 className="mb-3 mt-1 text-neutral-500">{t('wallets')}</h4>
            <div className="flex gap-2 overflow-x-auto p-1 md:grid md:grid-cols-3 md:overflow-x-visible md:p-0">
              {sortedWallets.map(function (wallet) {
                const { showCheck, showInstall, showQrCode } =
                  getWalletState(wallet)

                return (
                  <button
                    className="group relative mb-2 flex size-30 shrink-0 flex-col items-center justify-center gap-2 rounded-lg bg-neutral-50/80 p-2 transition-shadow duration-300 hover:shadow-sm md:mb-0"
                    key={wallet.id}
                    onClick={() => handleWalletClick(wallet)}
                    ref={function (button) {
                      if (button) {
                        walletButtonRefs.current.set(wallet.id, button)
                      } else {
                        walletButtonRefs.current.delete(wallet.id)
                      }
                    }}
                  >
                    {showCheck && (
                      <div className="absolute right-2 top-2">
                        <Tooltip
                          id="wallet-installed"
                          text={t('installed')}
                          variant="simple"
                        >
                          <OrangeCheckIcon size="small" />
                        </Tooltip>
                      </div>
                    )}
                    <div className="size-14">{renderLogo(wallet)}</div>
                    <span className="text-center text-sm font-medium text-neutral-950">
                      {wallet.name}
                    </span>
                    {showInstall && (
                      <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-white/80 opacity-0 transition-all duration-300 group-hover:opacity-100 group-hover:backdrop-blur-2">
                        <div className="flex items-center gap-1 text-orange-500 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                          <DownloadIcon />
                          <span className="text-sm font-semibold">
                            {t('install')}
                          </span>
                        </div>
                      </div>
                    )}
                    {showQrCode && (
                      <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-white/80 opacity-0 transition-all duration-300 group-hover:opacity-100 group-hover:backdrop-blur-2">
                        <div className="flex items-center gap-1 text-orange-500 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                          <QrcodePlaceholderIcon fill="currentColor" />
                          <span className="text-sm font-semibold">
                            {t('scan')}
                          </span>
                        </div>
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
            <UnexpectedError show={unexpectedError} />
          </div>
          {renderDetailView && (
            <div
              className={`absolute inset-0 m-4 transition-transform duration-300 ${
                showDetailView ? 'translate-x-0' : 'translate-x-full'
              }`}
              ref={detailViewRef}
            >
              {selectedWallet && renderDetailView(selectedWallet, handleBack)}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
