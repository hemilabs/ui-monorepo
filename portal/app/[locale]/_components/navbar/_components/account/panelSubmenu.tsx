import { type AnalyticsEvent } from 'app/analyticsEvents'
import { Chevron } from 'components/icons/chevron'
import { useUmami } from 'hooks/useUmami'
import {
  type Dispatch,
  type KeyboardEvent,
  type ReactNode,
  type SetStateAction,
  useCallback,
  useRef,
} from 'react'
import ReactDOM from 'react-dom'
import { getDrawerPortalContainer } from 'utils/document'

import { useFlyoutPanel } from '../../_hooks/useFlyoutPanel'

import { PanelButton } from './panelButton'

type Props = {
  children: ReactNode
  event: AnalyticsEvent
  icon: ReactNode
  id: string
  openSubmenu: string | undefined
  setOpenSubmenu: Dispatch<SetStateAction<string | undefined>>
  text: string
  value?: string
}

export const PanelSubmenu = function ({
  children,
  event,
  icon,
  id,
  openSubmenu,
  setOpenSubmenu,
  text,
  value,
}: Props) {
  const { track } = useUmami()
  const isOpen = openSubmenu === id
  const setIsOpen = useCallback(
    (open: boolean) =>
      setOpenSubmenu(current =>
        open ? id : current === id ? undefined : current,
      ),
    [id, setOpenSubmenu],
  )
  const triggerRef = useRef<HTMLButtonElement>(null)
  const { onMenuKeyDown, panelRef, position } = useFlyoutPanel({
    isOpen,
    setIsOpen,
    triggerRef,
  })

  const onSubmenuKeyDown = function (e: KeyboardEvent) {
    onMenuKeyDown(e)
    if (e.key === 'Escape') {
      // React events bubble through portals: the parent panel would close too.
      e.stopPropagation()
    }
  }

  const onClick = function () {
    if (!isOpen) {
      track?.(event)
    }
    setIsOpen(!isOpen)
  }

  const portalContainer = getDrawerPortalContainer()

  return (
    <>
      <PanelButton
        aria-expanded={isOpen}
        aria-haspopup="true"
        icon={icon}
        onClick={onClick}
        ref={triggerRef}
        rightSection={
          <>
            {value && (
              <span className="capitalize text-neutral-950">{value}</span>
            )}
            <Chevron.Right className="[&>path]:fill-neutral-500" />
          </>
        }
        selected={isOpen}
        text={text}
      />
      {isOpen &&
        portalContainer &&
        ReactDOM.createPortal(
          <div
            className="fixed z-40 flex w-64 flex-col overflow-y-auto rounded-lg bg-white p-1 shadow-lg"
            onKeyDown={onSubmenuKeyDown}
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
