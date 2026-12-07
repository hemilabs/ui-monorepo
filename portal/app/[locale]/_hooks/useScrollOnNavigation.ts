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
      // Query-only updates (tabs, filters) keep the reader where they are.
      const onlySearchChanged =
        previous.current?.hash === hash &&
        previous.current.pathname === pathname &&
        previous.current.search !== search
      previous.current = { hash, pathname, search }
      if (onlySearchChanged) {
        return
      }
      const target = hash ? document.getElementById(hash.slice(1)) : null
      if (target) {
        target.scrollIntoView({ block: 'start' })
        return
      }
      // Skipped on a pop so the browser's own scroll restoration survives Back.
      if (navigationType !== 'POP') {
        scrollContainer.current?.scrollTo({ top: 0 })
      }
    },
    [hash, key, navigationType, pathname, scrollContainer, search],
  )
}
