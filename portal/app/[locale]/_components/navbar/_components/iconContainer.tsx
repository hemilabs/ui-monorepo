import { type ReactNode } from 'react'

export const IconContainer = ({
  children,
  hoverClassName = 'group-hover/item:[&_svg>path]:fill-neutral-950',
  selected = false,
  selectedClassName = '[&_svg>path]:fill-orange-600',
}: {
  children: ReactNode
  hoverClassName?: string
  selected?: boolean
  selectedClassName?: string
}) => (
  <div
    className={`flex size-5 items-center justify-center rounded-md transition-colors duration-300 ${
      selected
        ? selectedClassName
        : `group-hover/nav:[&_svg>path]:fill-neutral-950 ${hoverClassName}`
    }`}
  >
    {children}
  </div>
)
