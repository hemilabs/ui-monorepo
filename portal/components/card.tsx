import { ComponentProps } from 'react'

const shadowClassName = {
  /* eslint-disable sort-keys */
  none: 'shadow-none',
  bs: 'shadow-bs',
  sm: 'shadow-sm',
  md: 'shadow-md',
  lg: 'shadow-lg',
  xl: 'shadow-xl',
  /* eslint-enable sort-keys */
} as const

type Props = ComponentProps<'div'> & { shadow?: keyof typeof shadowClassName }

export const Card = ({ shadow = 'md', ...props }: Props) => (
  <div
    className={`card-container rounded-xl bg-white ${shadowClassName[shadow]}`}
    {...props}
  />
)
