import { flexRender, Row } from '@tanstack/react-table'
import { ComponentProps, ComponentType } from 'react'

import { StaticCellContent } from './staticCellContent'

type Props<TData> = {
  CellComponent: ComponentType<ComponentProps<'td'>>
  onRowClick?: (row: TData) => void
  onRowHover?: (index: number | null) => void
  rows: Row<TData>[]
}

export const StaticRows = <TData,>({
  CellComponent,
  onRowClick,
  onRowHover,
  rows,
}: Props<TData>) => (
  <>
    {rows.map(row => (
      <tr
        className="group/row"
        key={row.id}
        onClick={onRowClick ? () => onRowClick(row.original) : undefined}
        onMouseEnter={onRowHover ? () => onRowHover(row.index) : undefined}
        onMouseLeave={onRowHover ? () => onRowHover(null) : undefined}
      >
        {row.getVisibleCells().map(cell => (
          <CellComponent
            key={cell.id}
            style={{ width: cell.column.columnDef.meta?.width }}
          >
            <StaticCellContent meta={cell.column.columnDef.meta}>
              {flexRender(cell.column.columnDef.cell, cell.getContext())}
            </StaticCellContent>
          </CellComponent>
        ))}
      </tr>
    ))}
  </>
)
