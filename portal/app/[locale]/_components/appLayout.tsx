import { useWindowSize } from '@hemilabs/react-hooks/useWindowSize'
import { ConnectWalletsDrawer } from 'components/connectWallets/connectWalletsDrawer'
import { Drawer } from 'components/drawer'
import { useDrawerContext } from 'hooks/useDrawerContext'
import { useUmami } from 'hooks/useUmami'
import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { screenBreakpoints } from 'styles'

import { useScrollOnNavigation } from '../_hooks/useScrollOnNavigation'

import { AppLayoutContainer } from './appLayoutContainer'
import { Header } from './header'
import { MainContainer } from './mainContainer'
import { MobileBottomBar } from './mobileBottomBar'
import { NavbarDrawer } from './navbar/navbarDrawer'
import { NavBarUrlSync } from './navbar/navBarUrlSync'
import { TestnetIndicator } from './testnetIndicator'

const WalletDrawer = function ({ closeDrawer }: { closeDrawer: VoidFunction }) {
  const { track } = useUmami()
  const { walletType } = useDrawerContext()

  const onClose = useCallback(
    function onWalletDrawerClose() {
      track?.('close wallet drawer')
      closeDrawer()
    },
    [closeDrawer, track],
  )

  return (
    <Drawer onClose={onClose}>
      <ConnectWalletsDrawer closeDrawer={closeDrawer} walletType={walletType} />
    </Drawer>
  )
}

type Props = {
  children: ReactNode
}

export const AppLayout = function ({ children }: Props) {
  const [isNavbarOpen, setIsNavbarOpen] = useState(false)
  const [navbarDrawerMounted, setNavbarDrawerMounted] = useState(false)
  const { width } = useWindowSize()
  const { closeDrawer, isDrawerOpen } = useDrawerContext()
  const scrollContainer = useRef<HTMLDivElement>(null)

  useScrollOnNavigation(scrollContainer)

  const openNavbar = useCallback(function openNavbar() {
    setIsNavbarOpen(true)
    setNavbarDrawerMounted(true)
  }, [])

  const closeMenu = useCallback(() => setIsNavbarOpen(false), [])

  const closeNavbar = useCallback(function closeNavbar() {
    setIsNavbarOpen(false)
    setNavbarDrawerMounted(false)
  }, [])

  const toggleMenu = useCallback(
    function toggleMenu() {
      if (isNavbarOpen) {
        setIsNavbarOpen(false)
      } else {
        openNavbar()
      }
    },
    [isNavbarOpen, openNavbar],
  )

  useEffect(
    function closeNavbarWhenDesktopLayout() {
      if (width >= screenBreakpoints.xl) {
        closeNavbar()
      }
    },
    [closeNavbar, width],
  )

  const showNavbarDrawer = navbarDrawerMounted && width < screenBreakpoints.xl

  return (
    <>
      <AppLayoutContainer>
        <Suspense>
          <NavBarUrlSync closeNavbar={closeNavbar} />
        </Suspense>
        <div className="relative hidden md:block">
          <TestnetIndicator />
        </div>
        <Header
          isMenuOpen={isNavbarOpen}
          openNavbar={openNavbar}
          toggleMenu={toggleMenu}
        />
        <MainContainer>
          <div className="relative md:hidden">
            <TestnetIndicator />
          </div>
          <div className="h-full overflow-y-auto" ref={scrollContainer}>
            <div className="relative h-full overflow-x-hidden pb-3 pt-4 md:pt-12">
              {children}
            </div>
          </div>
        </MainContainer>
        {showNavbarDrawer && (
          <Drawer onClose={closeNavbar} open={isNavbarOpen} position="left">
            <NavbarDrawer />
          </Drawer>
        )}
        {isDrawerOpen && <WalletDrawer closeDrawer={closeDrawer} />}
      </AppLayoutContainer>
      <MobileBottomBar
        closeMenu={closeMenu}
        isMenuOpen={isNavbarOpen}
        openMenu={openNavbar}
      />
    </>
  )
}
