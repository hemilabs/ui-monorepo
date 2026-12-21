import { ComponentProps } from 'react'

export const StaticColumn = ({ className, ...props }: ComponentProps<'td'>) => (
  <td
    className={`h-14 cursor-pointer border-b border-solid border-neutral-300/55 bg-white py-2.5 align-middle first:pl-4 last:pr-4 group-hover/row:bg-neutral-50 ${
      className ?? ''
    }`}
    {...props}
  />
)
