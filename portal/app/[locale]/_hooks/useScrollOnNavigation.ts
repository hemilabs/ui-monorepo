import { type RefObject, useEffect, useRef } from 'react'
import { type Location, useLocation, useNavigationType } from 'react-router'

type Visited = Pick<Location, 'hash' | 'pathname' | 'search'>

const isQueryUpdate = ({
  current,
  navigationType,
  previous,
}: {
  current: Visited
  navigationType: ReturnType<typeof useNavigationType>
  previous: Visited | undefined
}) =>
  (navigationType === 'REPLACE' || !current.hash) &&
  previous?.hash === current.hash &&
  previous.pathname === current.pathname &&
  previous.search !== current.search

export const useScrollOnNavigation = function (
  scrollContainer: RefObject<HTMLElement | null>,
) {
  const { hash, key, pathname, search } = useLocation()
  const navigationType = useNavigationType()
  const previous = useRef<Visited>(undefined)

  useEffect(
    function scrollOnNavigation() {
      const current = { hash, pathname, search }
      const isFirstLoad = previous.current === undefined
      const skipQueryUpdate = isQueryUpdate({
        current,
        navigationType,
        previous: previous.current,
      })
      previous.current = current
      // Skipped on a pop so the browser's own scroll restoration survives Back,
      // except on the first load, where a shared link must reach its section.
      if (skipQueryUpdate || (navigationType === 'POP' && !isFirstLoad)) {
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
