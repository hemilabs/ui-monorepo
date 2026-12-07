import { useOnClickOutside } from '@hemilabs/react-hooks/useOnClickOutside'
import { useWindowSize } from '@hemilabs/react-hooks/useWindowSize'
import { AnalyticsEvent } from 'app/analyticsEvents'
import { Chevron } from 'components/icons/chevron'
import { LanguageIcon } from 'components/icons/languageIcon'
import { LegalIcon } from 'components/icons/legalIcon'
import { useUmami } from 'hooks/useUmami'
import { getLocalizedLocaleName } from 'i18n/routing'
import {
  type ComponentProps,
  type MouseEventHandler,
  type ReactNode,
  useState,
} from 'react'
import ReactDOM from 'react-dom'
import { screenBreakpoints } from 'styles'
import { useLocale, useTranslations } from 'use-intl'
import { getDrawerPortalContainer, getPortalContainer } from 'utils/document'

import { BuildInfo } from './buildInfo'
import { HelpButton } from './helpButton'
import { LanguageList } from './languageList'
import { LegalText } from './legalText'

type Selectable = { selected?: boolean }
type Props = {
  event?: AnalyticsEvent
  icon?: ReactNode
  text: string
  value?: string
}

const IconContainer = ({
  children,
  selected,
}: Selectable & { children: ReactNode }) => (
  <div
    className={`flex h-10 w-10 items-center justify-center rounded-lg bg-neutral-50 md:h-4 md:w-4 group-hover/row:[&>svg>path]:fill-neutral-950 ${
      selected
        ? '[&>svg>path]:fill-neutral-950'
        : '[&>svg>path]:fill-neutral-500'
    }`}
  >
    {children}
  </div>
)

const Row = (props: { children: ReactNode } & ComponentProps<'div'>) => (
  <div
    className="group/row flex h-14 items-center justify-between px-4 md:h-8 md:px-3 md:py-2"
    {...props}
  />
)

const MenuContainer = ({
  children,
  isOpen,
  ref,
  ...props
}: ComponentProps<'div'> & {
  isOpen: boolean
}) => (
  <div
    {...props}
    className={`w-full cursor-pointer rounded-lg transition-colors duration-300 ${isOpen ? 'rounded-lg bg-neutral-50' : 'hover:bg-neutral-50'}`}
    ref={ref}
  >
    {children}
  </div>
)

const ItemText = ({
  selected = false,
  text,
}: Pick<Props, 'text'> & Selectable) => (
  <span
    className={`text-base font-medium transition-colors duration-300 group-hover/row:text-neutral-950 md:text-sm ${
      selected ? 'text-neutral-950' : 'text-neutral-700'
    }`}
  >
    {text}
  </span>
)

const ItemWithSubmenu = function ({
  event,
  icon,
  subMenu,
  text,
  value,
}: Required<Omit<Props, 'value'>> &
  Pick<Props, 'value'> & {
    subMenu: ReactNode
  }) {
  const [isOpen, setIsOpen] = useState(false)
  const { track } = useUmami()

  const ref = useOnClickOutside<HTMLDivElement>(() => setIsOpen(false))

  const onMouseEnter = function () {
    setIsOpen(true)
    track?.(event)
  }

  const onMouseLeave = function () {
    setIsOpen(false)
    track?.(event)
  }

  return (
    <MenuContainer
      isOpen={isOpen}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      ref={ref}
    >
      <Row>
        <div className="flex items-center gap-x-4 md:gap-x-2">
          <IconContainer selected={isOpen}>{icon}</IconContainer>
          <ItemText selected={isOpen} text={text} />
        </div>
        {value && (
          <div className="flex items-center gap-x-2 capitalize">
            <div className="hidden md:block">
              <ItemText selected={true} text={value} />
            </div>
            <Chevron.Right />
          </div>
        )}
      </Row>
      {isOpen && subMenu}
    </MenuContainer>
  )
}

const LanguageMenu = () => (
  <div className="absolute bottom-0 right-0 z-40 flex h-fit w-52 -translate-x-8 -translate-y-32 flex-col items-start justify-center rounded-lg bg-white p-2 shadow-lg md:top-0 md:translate-x-48 md:translate-y-1 md:p-1">
    <LanguageList />
  </div>
)

const LegalAndPrivacy = () => (
  <div className="absolute bottom-0 right-0 z-20 flex w-64 -translate-x-8 -translate-y-18 flex-col items-start gap-x-2 rounded-lg bg-white p-4 shadow-lg md:translate-x-60 md:translate-y-7">
    <LegalText />
  </div>
)

const Backdrop = ({
  onClick,
}: {
  onClick: MouseEventHandler<HTMLDivElement>
}) => (
  <div
    className="absolute left-0 top-0 z-20 h-screen w-screen bg-gradient-to-b from-neutral-950/0 to-neutral-950/25 md:hidden"
    onClick={onClick}
  />
)

export const Help = function () {
  const [isOpen, setIsOpen] = useState(false)
  const ref = useOnClickOutside<HTMLDivElement>(() => setIsOpen(false))
  const t = useTranslations('navbar.help')
  const activeLocale = useLocale()

  const { width } = useWindowSize()
  // Below `xl`, the navbar is rendered inside a Drawer portaled to body, so
  // portal the panel to body too — otherwise it lands in #app-layout-container,
  // whose backdrop-blur traps it under the Drawer overlay, which eats the clicks.
  const isInlineNavbar = width >= screenBreakpoints.xl
  const helpPortalContainer = isInlineNavbar
    ? getPortalContainer()
    : getDrawerPortalContainer()

  return (
    <div className="cursor-pointer" ref={ref}>
      {isOpen && <Backdrop onClick={() => setIsOpen(!isOpen)} />}
      <HelpButton isOpen={isOpen} setIsOpen={setIsOpen} />

      {isOpen &&
        helpPortalContainer &&
        ReactDOM.createPortal(
          <div
            className="absolute bottom-14 left-0 z-30 flex h-fit w-full flex-col items-start rounded-t-2xl bg-white p-4 pb-3 shadow-lg sm:bottom-0 md:top-0 md:w-64 md:translate-x-58 md:translate-y-2 md:rounded-lg md:p-1 xl:translate-x-2"
            onMouseDown={e => e.stopPropagation()}
            onTouchStart={e => e.stopPropagation()}
          >
            <ItemWithSubmenu
              event="nav - language"
              icon={<LanguageIcon className="size-5 md:size-4" />}
              subMenu={<LanguageMenu />}
              text={t('language')}
              value={getLocalizedLocaleName(activeLocale)}
            />
            <ItemWithSubmenu
              event="nav - legal and privacy"
              icon={<LegalIcon className="size-5 md:size-4" />}
              subMenu={<LegalAndPrivacy />}
              text={t('legal-and-privacy')}
            />
            <BuildInfo />
          </div>,
          helpPortalContainer,
        )}
    </div>
  )
}
