import { useCallback, useLayoutEffect, useRef } from 'react'

export const useScrollFades = function () {
  const contentRef = useRef<HTMLDivElement>(null)
  const fadeAboveRef = useRef<HTMLDivElement>(null)
  const fadeBelowRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const updateFades = useCallback(function updateFades() {
    const element = scrollRef.current
    if (!element || !fadeAboveRef.current || !fadeBelowRef.current) {
      return
    }
    fadeAboveRef.current.style.opacity = element.scrollTop > 0 ? '1' : '0'
    fadeBelowRef.current.style.opacity =
      element.scrollHeight - element.scrollTop - element.clientHeight > 1
        ? '1'
        : '0'
  }, [])

  useLayoutEffect(
    function watchScrollArea() {
      const content = contentRef.current
      const element = scrollRef.current
      if (!content || !element) {
        return undefined
      }
      updateFades()
      const observer = new ResizeObserver(updateFades)
      observer.observe(content)
      observer.observe(element)
      return () => observer.disconnect()
    },
    [updateFades],
  )

  return {
    contentRef,
    fadeAboveRef,
    fadeBelowRef,
    onScroll: updateFades,
    scrollRef,
  }
}
