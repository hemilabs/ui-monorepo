import { type ColumnMeta } from '@tanstack/react-table'
import { ReactNode } from 'react'

type Props = {
  children: ReactNode
  meta: ColumnMeta<unknown, unknown> | undefined
}

export const StaticCellContent = ({ children, meta }: Props) => (
  <div className={`flex items-center ${meta?.className ?? 'justify-start'}`}>
    {children}
  </div>
)
