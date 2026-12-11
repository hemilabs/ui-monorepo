import { Link } from 'components/link'
import { useUmami } from 'hooks/useUmami'
import { usePathname } from 'i18n/navigation'
import { cloneElement, isValidElement, Suspense } from 'react'
import { isSamePathOrUnder } from 'utils/url'

import { IconContainer } from './iconContainer'
import { ItemContainer, ItemLinkProps, ItemText, Row } from './navItem'

type Props = {
  onClick?: VoidFunction
  selected?: boolean
} & ItemLinkProps

const PageLinkUI = ({
  href,
  icon,
  onClick,
  rightSection,
  selected,
  text,
}: Omit<Props, 'event'>) => (
  <ItemContainer selected={selected}>
    <Link
      aria-current={selected ? 'page' : undefined}
      className="w-full"
      href={href}
      onClick={onClick}
    >
      <Row>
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
      </Row>
    </Link>
  </ItemContainer>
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
  onClick,
  rightSection,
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
    rightSection,
    selected,
    text,
  }

  return (
    <Suspense fallback={<PageLinkUI {...props} onClick={onClick} />}>
      <PageLinkImpl event={event} onClick={onClick} {...props} />
    </Suspense>
  )
}
