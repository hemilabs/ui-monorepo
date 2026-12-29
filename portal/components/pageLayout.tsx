import { ReactNode } from 'react'

/* eslint-disable sort-keys */
const variantClassName = {
  center: 'max-w-5xl px-4',
  wide: 'lg:px-12 lg:pb-12 px-4',
} as const
/* eslint-enable sort-keys */

type Props = {
  children: ReactNode
  variant: keyof typeof variantClassName
}

export const PageLayout = ({ children, variant }: Props) => (
  <div className={`mx-auto ${variantClassName[variant]}`}>{children}</div>
)
