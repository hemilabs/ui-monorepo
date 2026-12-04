import { useOnClickOutside } from '@hemilabs/react-hooks/useOnClickOutside'
import { Chevron } from 'components/icons/chevron'
import { useMenuKeyboard } from 'hooks/useMenuKeyboard'
import {
  type KeyboardEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import ReactDOM from 'react-dom'
import { getDrawerPortalContainer } from 'utils/document'

import { getFlyoutPosition } from '../_utils/flyoutPosition'

import { IconContainer } from './iconContainer'
import { ItemContainer, ItemText, Row } from './navItem'

type Props = {
  children: ReactNode
  icon: ReactNode
  text: string
}

const stopEscapeKeyUp = function (e: globalThis.KeyboardEvent) {
  if (e.key === 'Escape') {
    e.stopPropagation()
  }
}

export const NavFlyout = function ({ children, icon, text }: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const [position, setPosition] =
    useState<ReturnType<typeof getFlyoutPosition>>()
  const triggerRef = useRef<HTMLDivElement>(null)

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
    [isOpen, panelRef],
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

  const onTriggerKeyDown = function (e: KeyboardEvent) {
    if (e.key !== 'Enter' && e.key !== ' ') {
      onMenuKeyDown(e)
      return
    }
    e.preventDefault()
    setIsOpen(!isOpen)
  }

  const portalContainer = getDrawerPortalContainer()

  return (
    <>
      <ItemContainer
        aria-expanded={isOpen}
        aria-haspopup="true"
        onClick={() => setIsOpen(open => !open)}
        onKeyDown={onTriggerKeyDown}
        ref={triggerRef}
        role="button"
        selected={isOpen}
        selectedClassName="bg-neutral-100"
        tabIndex={0}
      >
        <Row>
          <IconContainer
            selected={isOpen}
            selectedClassName="[&_svg>path]:fill-neutral-950"
          >
            {icon}
          </IconContainer>
          <ItemText
            selected={isOpen}
            selectedClassName="text-neutral-950"
            text={text}
          />
          <Chevron.Right
            className={`ml-auto [&>path]:fill-neutral-500 ${
              isOpen ? 'block' : 'hidden md:group-hover/nav:block'
            }`}
          />
        </Row>
      </ItemContainer>
      {isOpen &&
        portalContainer &&
        ReactDOM.createPortal(
          <div
            className="fixed z-40 flex w-64 flex-col overflow-y-auto rounded-lg bg-white p-1 shadow-lg"
            onKeyDown={onMenuKeyDown}
            onMouseDown={e => e.stopPropagation()}
            onTouchStart={e => e.stopPropagation()}
            ref={panelRef}
            style={position}
          >
            {children}
          </div>,
          portalContainer,
        )}
    </>
  )
}
