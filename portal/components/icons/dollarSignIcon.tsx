import { ComponentProps } from 'react'

export const DollarSignIcon = (props: ComponentProps<'svg'>) => (
  <svg
    fill="none"
    height={16}
    viewBox="0 0 16 16"
    width={16}
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <path
      d="M6.375 5.5h.875v1.75h-.875a.875.875 0 1 1 0-1.75Zm2.375 5V8.75h.875a.875.875 0 0 1 0 1.75H8.75Z"
      fill="currentColor"
    />
    <path
      clipRule="evenodd"
      d="M15 8A7 7 0 1 1 1 8a7 7 0 0 1 14 0ZM7.25 3.75a.75.75 0 0 1 1.5 0V4h2.5a.75.75 0 1 1 0 1.5h-2.5v1.75h.875a2.375 2.375 0 1 1 0 4.75H8.75v.25a.75.75 0 1 1-1.5 0V12h-2.5a.75.75 0 1 1 0-1.5h2.5V8.75h-.875a2.375 2.375 0 1 1 0-4.75h.875v-.25Z"
      fill="currentColor"
      fillRule="evenodd"
    />
  </svg>
)
