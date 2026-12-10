import { Link } from 'components/link'
import { useUmami } from 'hooks/useUmami'
import { usePathname } from 'i18n/navigation'
import { cloneElement, isValidElement, Suspense } from 'react'
import { isSamePathOrUnder } from 'utils/url'

import { IconContainer as DefaultIconContainer } from './iconContainer'
import { ItemContainer, ItemLinkProps, ItemText, Row } from './navItem'

type Props = {
  onClick?: VoidFunction
  selected?: boolean
} & ItemLinkProps

const PageLinkUI = ({
  href,
  icon,
  iconContainer: IconContainer = DefaultIconContainer,
  itemContainer: ContainerComponent = ItemContainer,
  onClick,
  rightSection,
  row: RowComponent = Row,
  selected,
  text,
}: Omit<Props, 'event'>) => (
  <ContainerComponent selected={selected}>
    <Link
      aria-current={selected ? 'page' : undefined}
      className="w-full"
      href={href}
      onClick={onClick}
    >
      <RowComponent>
        <IconContainer selected={selected}>
          {isValidElement(icon)
            ? // Need to use any so I don't type _all_ icons with "selected" as optional props
              // Not ideal, but it does the job
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              cloneElement(icon, { selected } as any)
            : icon}
        </IconContainer>
        <ItemText selected={selected} text={text} />
        {rightSection}
      </RowComponent>
    </Link>
  </ContainerComponent>
)

const PageLinkImpl = function ({ event, onClick, ...props }: Props) {
  const { enabled, track } = useUmami()

  const onLinkClick = function () {
    if (enabled && event) {
      track(event)
    }
    onClick?.()
  }

  return <PageLinkUI {...props} onClick={onLinkClick} />
}

export const PageLink = function ({
  event,
  href,
  icon,
  itemContainer,
  onClick,
  rightSection,
  row,
  text,
}: ItemLinkProps & Pick<Props, 'onClick'>) {
  const pathname = usePathname()

  const selected =
    typeof href === 'string'
      ? isSamePathOrUnder(pathname, href)
      : !!href.pathname && isSamePathOrUnder(pathname, href.pathname)

  const props = {
    href,
    icon,
    itemContainer,
    rightSection,
    row,
    selected,
    text,
  }

  return (
    <Suspense fallback={<PageLinkUI {...props} onClick={onClick} />}>
      <PageLinkImpl event={event} onClick={onClick} {...props} />
    </Suspense>
  )
}
