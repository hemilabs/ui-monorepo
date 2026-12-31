import { ComponentProps } from 'react'

export const UserIcon = (props: ComponentProps<'svg'>) => (
  <svg
    fill="none"
    height={16}
    viewBox="0 0 16 16"
    width={16}
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <path
      d="M11 4.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM2 14.5c0-3 2.7-5.25 6-5.25s6 2.25 6 5.25H2Z"
      fill="#A3A3A3"
    />
  </svg>
)
