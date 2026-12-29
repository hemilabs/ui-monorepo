import { HemiSymbol } from 'components/icons/hemiSymbol'
import { Link } from 'components/link'

import { HemiLogoFull } from './hemiLogo'

const logos = {
  full: <HemiLogoFull />,
  symbol: <HemiSymbol />,
} as const

const variantClassName = {
  full: 'w-full',
  symbol: 'size-6',
} as const

type Props = {
  variant: keyof typeof logos
}

export const HomeLink = ({ variant }: Props) => (
  <Link className={variantClassName[variant]} href="/">
    {logos[variant]}
  </Link>
)
