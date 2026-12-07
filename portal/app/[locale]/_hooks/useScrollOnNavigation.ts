import { type RefObject, useEffect, useRef } from 'react'
import { type Location, useLocation, useNavigationType } from 'react-router'

type Visited = Pick<Location, 'hash' | 'pathname' | 'search'>

export const useScrollOnNavigation = function (
  scrollContainer: RefObject<HTMLElement | null>,
) {
  const { hash, key, pathname, search } = useLocation()
  const navigationType = useNavigationType()
  const previous = useRef<Visited>(undefined)

  useEffect(
    function scrollOnNavigation() {
      const isFirstLoad = previous.current === undefined
      // Query controls (tabs, network) replace the URL and keep the reader in place.
      const isQueryUpdate =
        navigationType === 'REPLACE' &&
        previous.current?.hash === hash &&
        previous.current.pathname === pathname &&
        previous.current.search !== search
      previous.current = { hash, pathname, search }
      // Skipped on a pop so the browser's own scroll restoration survives Back,
      // except on the first load, where a shared link must reach its section.
      if (isQueryUpdate || (navigationType === 'POP' && !isFirstLoad)) {
        return
      }
      const target = hash ? document.getElementById(hash.slice(1)) : null
      if (target) {
        target.scrollIntoView({ block: 'start' })
        return
      }
      if (navigationType !== 'POP') {
        scrollContainer.current?.scrollTo({ top: 0 })
      }
    },
    [hash, key, navigationType, pathname, scrollContainer, search],
  )
}
