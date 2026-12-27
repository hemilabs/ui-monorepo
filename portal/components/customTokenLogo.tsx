import { HemiSubLogo } from 'components/hemiSubLogo'
import { Token } from 'types/token'

// Prefer ordering these by value rather than by key
/* eslint-disable sort-keys */
const sizeClassName = {
  xSmall: 'size-4 text-[5px]',
  small: 'size-5 text-[6px]',
  medium: 'size-6 text-[7px]',
  large: 'size-8 text-[8px]',
} as const
/* eslint-enable sort-keys */

type Size = keyof typeof sizeClassName

type Props = {
  size: Size
  token: Token
}

export const CustomTokenLogo = ({ size, token }: Props) => (
  <>
    <div
      className={`flex items-center justify-center rounded-full ${sizeClassName[size]} truncate border border-solid border-white bg-neutral-50 font-semibold text-neutral-700`}
    >
      {token.symbol}
    </div>
    <HemiSubLogo size={size} token={token} />
  </>
)
