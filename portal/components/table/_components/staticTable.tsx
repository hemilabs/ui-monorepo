import { flexRender, Table } from '@tanstack/react-table'
import { ComponentProps, ComponentType, ReactNode } from 'react'
import Skeleton from 'react-loading-skeleton'

import { StaticCellContent } from './staticCellContent'
import { StaticRows } from './staticRows'

type Props<TData> = {
  CellComponent: ComponentType<ComponentProps<'td'>>
  loading: boolean
  onRowClick?: (row: TData) => void
  onRowHover?: (index: number | null) => void
  placeholder?: ReactNode
  skeletonRows: number
  table: Table<TData>
}

export function StaticTable<TData>({
  CellComponent,
  loading,
  onRowClick,
  onRowHover,
  placeholder,
  skeletonRows,
  table,
}: Props<TData>) {
  const { rows } = table.getRowModel()
  const columns = table.getVisibleLeafColumns()

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-auto rounded-lg bg-neutral-100 shadow-sm"
      style={{
        scrollbarColor: '#d4d4d4 transparent',
        scrollbarWidth: 'thin',
      }}
    >
      <div className="flex min-h-full w-max min-w-full flex-col">
        <table className="w-full shrink-0 border-separate border-spacing-0 whitespace-nowrap">
          <thead>
            {table.getHeaderGroups().map(headerGroup => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map(header => (
                  <th
                    aria-sort={header.column.columnDef.meta?.ariaSort}
                    className="sticky top-0 z-10 h-10 bg-neutral-100 p-0 align-middle font-medium first:pl-4 last:pr-4"
                    key={header.id}
                    scope="col"
                    style={{ width: header.column.columnDef.meta?.width }}
                  >
                    <StaticCellContent meta={header.column.columnDef.meta}>
                      {flexRender(
                        header.column.columnDef.header,
                        header.getContext(),
                      )}
                    </StaticCellContent>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          {!placeholder && (
            <tbody className="[&>tr:first-child>td:first-child]:rounded-tl-lg [&>tr:first-child>td:last-child]:rounded-tr-lg [&>tr:first-child>td]:border-t [&>tr:first-child>td]:border-black/5">
              {loading &&
                rows.length === 0 &&
                Array.from(Array(skeletonRows).keys()).map(index => (
                  <tr className="*:cursor-default" key={`skeleton-${index}`}>
                    {columns.map(column => (
                      <CellComponent
                        key={column.id}
                        style={{ width: column.columnDef.meta?.width }}
                      >
                        <StaticCellContent meta={column.columnDef.meta}>
                          <Skeleton className="w-16" />
                        </StaticCellContent>
                      </CellComponent>
                    ))}
                  </tr>
                ))}
              <StaticRows
                CellComponent={CellComponent}
                onRowClick={onRowClick}
                onRowHover={onRowHover}
                rows={rows}
              />
            </tbody>
          )}
        </table>
        <div
          className={`flex-1 bg-white ${
            placeholder || (rows.length === 0 && !loading) ? 'rounded-t-lg' : ''
          }`}
        >
          {placeholder}
        </div>
      </div>
    </div>
  )
}
