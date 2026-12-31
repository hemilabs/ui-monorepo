import { Table } from 'components/table'
import { ComponentProps } from 'react'
import Skeleton from 'react-loading-skeleton'
import { type EvmToken } from 'types/token'

import {
  type CompositionItemWithColor,
  useGetCompositionColumns,
} from './compositionColumns'

// Not the shared `Column`: this table's rows are shorter than the 56px it
// enforces with `min-h-14`, so it defines the cell chrome on its own.
const CompositionCell = ({ className, ...props }: ComponentProps<'td'>) => (
  <td
    className={`cursor-pointer border-b border-solid border-neutral-100 bg-white py-3 align-middle first:pl-4 last:pr-4 group-hover/row:bg-neutral-50 ${
      className ?? ''
    }`}
    {...props}
  />
)

type Props = {
  data: CompositionItemWithColor[]
  isPending: boolean
  onHoveredIndexChange: (index: number | null) => void
  peggedToken: EvmToken
}

export const CompositionTable = function ({
  data,
  isPending,
  onHoveredIndexChange,
  peggedToken,
}: Props) {
  const columns = useGetCompositionColumns(peggedToken)

  if (isPending) {
    return (
      <div className="w-full overflow-hidden rounded-lg bg-neutral-100 text-sm font-medium shadow-sm">
        <div className="h-10" />
        <div className="rounded-t-lg border-t border-black/5 bg-white">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              className="flex items-center border-b border-neutral-100 px-4 py-3"
              key={i}
            >
              <div className="flex flex-1 items-center gap-2">
                <Skeleton className="h-3 w-1" />
                <Skeleton className="w-20" />
              </div>
              <Skeleton className="w-12" />
              <Skeleton className="ml-4 w-10" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="w-full text-sm font-medium">
      <Table
        cellComponent={CompositionCell}
        columns={columns}
        containerClassName="flex flex-col"
        data={data}
        mode="static"
        onRowHover={onHoveredIndexChange}
      />
    </div>
  )
}
