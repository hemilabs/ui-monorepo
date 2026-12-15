import { ErrorBoundary } from 'components/errorBoundary'
import { CollectRewardsOperationProvider } from 'context/collectRewardsOperationContext'
import { ConnectWalletDrawerProvider } from 'context/connectWalletDrawerContext'
import { TunnelHistoryProvider } from 'context/tunnelHistoryContext'
import { WalletsContext } from 'context/walletsContext'
import { DocumentTitleProvider } from 'hooks/useDocumentTitle'
import { getMessages } from 'i18n/messages'
import { type Locale, locales, preferredLocale } from 'i18n/routing'
import { Suspense, use, useEffect } from 'react'
import { SkeletonTheme } from 'react-loading-skeleton'
import { Navigate, Outlet, useLocation, useParams } from 'react-router'
import { hasLocale, IntlProvider } from 'use-intl'

import { Analytics } from './_components/analytics'
import { AppLayout } from './_components/appLayout'
import { AppOverlays } from './_components/appOverlays'
import { NavbarDesktop } from './_components/navbar/navbarDesktop'
import { RouteError } from './_components/routeError'
import { Workers } from './_components/workers'

const Shell = function ({ locale }: { locale: Locale }) {
  const messages = use(getMessages(locale))
  useEffect(
    function syncDocumentLanguage() {
      document.documentElement.lang = locale
    },
    [locale],
  )

  return (
    <IntlProvider locale={locale} messages={messages}>
      <DocumentTitleProvider defaultTitle={messages.metadata.title}>
        <SkeletonTheme baseColor="#E5E5E5" highlightColor="#FAFAFA">
          <WalletsContext locale={locale}>
            <ConnectWalletDrawerProvider>
              <Analytics>
                <TunnelHistoryProvider>
                  <CollectRewardsOperationProvider>
                    <div className="flex h-dvh flex-nowrap justify-stretch bg-white">
                      <div className="max-xl:hidden">
                        <NavbarDesktop />
                      </div>
                      <AppLayout>
                        <ErrorBoundary
                          fallback={({ reset }) => <RouteError reset={reset} />}
                        >
                          {/* Last resort Suspense wrapper usage.
                      Ideally, Suspense wrappers should be added where needed in each page */}
                          <Suspense>
                            <Outlet />
                          </Suspense>
                        </ErrorBoundary>
                        <AppOverlays />
                        <Workers />
                      </AppLayout>
                    </div>
                  </CollectRewardsOperationProvider>
                </TunnelHistoryProvider>
              </Analytics>
            </ConnectWalletDrawerProvider>
          </WalletsContext>
        </SkeletonTheme>
      </DocumentTitleProvider>
    </IntlProvider>
  )
}

export const LocaleLayout = function () {
  const { locale } = useParams()
  const { hash, pathname, search } = useLocation()

  if (!hasLocale(locales, locale)) {
    return (
      <Navigate
        replace
        to={{ hash, pathname: `/${preferredLocale()}${pathname}`, search }}
      />
    )
  }

  return (
    <Suspense>
      <Shell locale={locale} />
    </Suspense>
  )
}
