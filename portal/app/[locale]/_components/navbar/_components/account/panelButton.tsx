import { type ComponentProps, type ReactNode } from 'react'

import { IconContainer } from '../iconContainer'
import { ItemText, Row } from '../navItem'

type Props = ComponentProps<'button'> & {
  icon: ReactNode
  rightSection?: ReactNode
  selected?: boolean
  text: string
}

export const PanelButton = ({
  icon,
  rightSection,
  selected = false,
  text,
  ...props
}: Props) => (
  <button
    {...props}
    className={`group/item flex items-center rounded-md transition-colors duration-300 ${
      selected ? 'bg-neutral-100' : 'hover:bg-neutral-100'
    }`}
    type="button"
  >
    <Row>
      <IconContainer
        selected={selected}
        selectedClassName="[&_svg>path]:fill-neutral-950"
      >
        {icon}
      </IconContainer>
      <ItemText
        selected={selected}
        selectedClassName="text-neutral-950"
        text={text}
      />
      {rightSection && (
        <div className="ml-auto flex items-center gap-x-0.5 text-sm font-medium">
          {rightSection}
        </div>
      )}
    </Row>
  </button>
)
