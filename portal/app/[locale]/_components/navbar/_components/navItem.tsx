import { type AnalyticsEvent } from 'app/analyticsEvents'
import { Link } from 'components/link'
import { ComponentProps, ReactNode } from 'react'

type Selectable = { selected?: boolean }

export const Row = (props: ComponentProps<'div'>) => (
  <div className="flex w-full flex-row items-center gap-2" {...props} />
)

export const ItemContainer = ({
  children,
  hoverClassName = 'hover:bg-neutral-100',
  selected = false,
  selectedClassName = 'bg-orange-50',
  ...props
}: Selectable &
  ComponentProps<'div'> & {
    hoverClassName?: string
    selectedClassName?: string
  }) => (
  <div
    {...props}
    className={`group/item group/nav flex cursor-pointer items-center justify-start rounded-md py-1.5 transition-colors duration-300 ${
      selected ? selectedClassName : hoverClassName
    }`}
  >
    {children}
  </div>
)

export type NavItemProps = {
  event?: AnalyticsEvent
  icon?: ReactNode
  rightSection?: ReactNode
  text: string
}

export const ItemText = ({
  hoverClassName = 'text-neutral-600 group-hover/item:text-neutral-950',
  selected = false,
  selectedClassName = 'text-orange-600',
  text,
}: Pick<NavItemProps, 'text'> &
  Selectable & { hoverClassName?: string; selectedClassName?: string }) => (
  <span
    className={`text-sm font-medium transition-colors duration-300 ${
      selected
        ? selectedClassName
        : `group-hover/nav:text-neutral-950 ${hoverClassName}`
    }`}
  >
    {text}
  </span>
)

export type ItemLinkProps = NavItemProps &
  Required<Pick<ComponentProps<typeof Link>, 'href'>>
