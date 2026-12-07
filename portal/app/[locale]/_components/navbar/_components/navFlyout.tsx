import { Chevron } from 'components/icons/chevron'
import { type KeyboardEvent, type ReactNode, useRef, useState } from 'react'
import ReactDOM from 'react-dom'
import { getDrawerPortalContainer } from 'utils/document'

import { useFlyoutPanel } from '../_hooks/useFlyoutPanel'

import { IconContainer } from './iconContainer'
import { ItemContainer, ItemText, Row } from './navItem'

type Props = {
  children: ReactNode | ((close: VoidFunction) => ReactNode)
  icon: ReactNode
  text: string
}

export const NavFlyout = function ({ children, icon, text }: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const triggerRef = useRef<HTMLDivElement>(null)
  const { onMenuKeyDown, panelRef, position } = useFlyoutPanel({
    isOpen,
    setIsOpen,
    triggerRef,
  })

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
            {typeof children === 'function'
              ? children(() => setIsOpen(false))
              : children}
          </div>,
          portalContainer,
        )}
    </>
  )
}
