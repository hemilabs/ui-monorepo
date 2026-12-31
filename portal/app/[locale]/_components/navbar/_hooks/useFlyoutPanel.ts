import { useOnClickOutside } from '@hemilabs/react-hooks/useOnClickOutside'
import { useMenuKeyboard } from 'hooks/useMenuKeyboard'
import {
  type KeyboardEvent,
  type RefObject,
  useLayoutEffect,
  useState,
} from 'react'

import { getFlyoutPosition } from '../_utils/flyoutPosition'

type Props = {
  isOpen: boolean
  setIsOpen: (isOpen: boolean) => void
  triggerRef: RefObject<HTMLElement | null>
}

const stopEscapeKeyUp = function (e: globalThis.KeyboardEvent) {
  if (e.key === 'Escape') {
    e.stopPropagation()
  }
}

export const useFlyoutPanel = function ({
  isOpen,
  setIsOpen,
  triggerRef,
}: Props) {
  const [position, setPosition] =
    useState<ReturnType<typeof getFlyoutPosition>>()

  const closeOnClickOutside = function (e: MouseEvent | TouchEvent) {
    // The trigger lives outside the portaled panel, and its own click toggles.
    if (triggerRef.current?.contains(e.target as Node)) {
      return
    }
    setIsOpen(false)
  }
  const panelRef = useOnClickOutside<HTMLDivElement>(closeOnClickOutside)

  useLayoutEffect(
    function placePanel() {
      if (!isOpen || !triggerRef.current || !panelRef.current) {
        return undefined
      }
      setPosition(
        getFlyoutPosition({
          panelHeight: panelRef.current.scrollHeight,
          trigger: triggerRef.current.getBoundingClientRect(),
          viewportHeight: window.innerHeight,
        }),
      )
      const close = function (e: Event) {
        if (e.target instanceof Node && panelRef.current?.contains(e.target)) {
          return
        }
        setIsOpen(false)
      }
      window.addEventListener('scroll', close, true)
      window.addEventListener('resize', close)
      return function () {
        window.removeEventListener('scroll', close, true)
        window.removeEventListener('resize', close)
      }
    },
    [isOpen, panelRef, setIsOpen, triggerRef],
  )

  const { onKeyDown } = useMenuKeyboard({
    isOpen,
    menuRef: panelRef,
    setIsOpen,
    triggerRef,
  })

  const onMenuKeyDown = function (e: KeyboardEvent) {
    if (e.key === 'Escape' && isOpen) {
      // The navbar Drawer below xl closes on the same Escape's keyup.
      window.addEventListener('keyup', stopEscapeKeyUp, {
        capture: true,
        once: true,
      })
    }
    onKeyDown(e)
  }

  return { onMenuKeyDown, panelRef, position }
}
