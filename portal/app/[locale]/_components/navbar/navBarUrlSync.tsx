import { useNetworkType } from 'hooks/useNetworkType'
import { usePathname } from 'i18n/navigation'
import { useEffect } from 'react'
import { useLocation } from 'react-router'

type Props = {
  closeNavbar: VoidFunction
}

// UI-less component so I can wrap it on suspense.
// Hooks can't be wrapped...

export const NavBarUrlSync = function ({ closeNavbar }: Props) {
  const [networkType] = useNetworkType()
  const pathname = usePathname()
  // Changes on every navigation, even to the same URL or just a new hash.
  const { key } = useLocation()

  useEffect(
    function closeNavBarOnUrlChangeMobile() {
      closeNavbar()
    },
    [closeNavbar, key, networkType, pathname],
  )
  return null
}
