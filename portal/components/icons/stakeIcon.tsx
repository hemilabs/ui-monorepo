import { ComponentProps } from 'react'

export const StakeIcon = (props: ComponentProps<'svg'>) => (
  <svg
    fill="none"
    height={16}
    viewBox="0 0 16 16"
    width={16}
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <path d="M8 1.5 14.25 5 8 8.5 1.75 5 8 1.5Z" fill="#A3A3A3" />
    <path
      d="M3.2 7.4 8 10.1l4.8-2.7 1.45.8L8 11.7 1.75 8.2l1.45-.8Z"
      fill="#A3A3A3"
    />
    <path
      d="M3.2 10.3 8 13l4.8-2.7 1.45.8L8 14.6l-6.25-3.5 1.45-.8Z"
      fill="#A3A3A3"
    />
  </svg>
)
