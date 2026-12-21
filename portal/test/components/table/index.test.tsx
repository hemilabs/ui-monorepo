import { Table } from 'components/table'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

type Row = { name: string }

const rows: Row[] = [{ name: 'first' }, { name: 'second' }]

describe('Table', function () {
  it.each(['static', 'virtual'] as const)(
    'does not call onRowClick for a loading skeleton row in %s mode',
    async function (mode) {
      const onRowClick = vi.fn()
      const CellComponent = (props: ComponentProps<'td'>) => (
        <td {...props} data-testid="custom-cell" />
      )
      const columns = [
        {
          accessorFn: (row: Row | null) => row?.name,
          header: 'Name',
          id: 'name',
        },
      ]

      const screen = await render(
        <Table
          cellComponent={CellComponent}
          columns={columns}
          data={[]}
          loading
          mode={mode}
          onRowClick={onRowClick}
          skeletonRows={1}
        />,
      )
      await expect.element(screen.getByTestId('custom-cell')).toBeVisible()
      const skeletonRow = screen.container.querySelector('tbody tr')

      if (!skeletonRow) {
        throw new Error('Expected a loading skeleton row')
      }

      skeletonRow.click()

      expect(onRowClick).not.toHaveBeenCalled()
    },
  )

  it('uses the custom cell component for the loading-more row', async function () {
    const CellComponent = (props: ComponentProps<'td'>) => (
      <td {...props} data-testid="custom-cell" />
    )
    const columns = [{ header: 'Name', id: 'name' }]

    const screen = await render(
      <Table
        cellComponent={CellComponent}
        columns={columns}
        data={[]}
        isFetching
        mode="virtual"
      />,
    )

    await expect.element(screen.getByTestId('custom-cell')).toBeVisible()
  })

  it('renders once per new data array', async function () {
    let cellRenders = 0
    const columns = [
      {
        accessorKey: 'name',
        cell({ getValue }) {
          cellRenders += 1
          return getValue()
        },
        header: 'Name',
        id: 'name',
      },
    ]
    const renderTable = () => (
      <Table columns={columns} data={[...rows]} mode="static" />
    )

    const screen = await render(renderTable())
    await expect.element(screen.getByText('second')).toBeVisible()
    const initialRenders = cellRenders

    await screen.rerender(renderTable())
    await new Promise(resolve => setTimeout(resolve, 50))

    expect(cellRenders).toBe(initialRenders + rows.length)
  })

  describe('static mode', function () {
    const columns = [
      {
        accessorKey: 'name',
        header: 'Name',
        id: 'name',
      },
    ]

    it('renders the header and the rows in one table', async function () {
      const screen = await render(
        <Table columns={columns} data={rows} mode="static" />,
      )

      await expect.element(screen.getByText('second')).toBeVisible()
      expect(screen.getByRole('table').elements()).toHaveLength(1)
      const table = screen.getByRole('table')
      await expect
        .element(table.getByRole('columnheader', { name: 'Name' }))
        .toBeVisible()
      expect(table.getByRole('cell').elements()).toHaveLength(rows.length)
    })

    it('shows the placeholder instead of the rows', async function () {
      const screen = await render(
        <Table
          columns={columns}
          data={rows}
          mode="static"
          placeholder={<p>Nothing here</p>}
        />,
      )

      await expect.element(screen.getByText('Nothing here')).toBeVisible()
      expect(screen.getByRole('cell').elements()).toHaveLength(0)
    })

    it('uses the custom cell component for the rows', async function () {
      const CellComponent = (props: ComponentProps<'td'>) => (
        <td {...props} data-testid="custom-cell" />
      )

      const screen = await render(
        <Table
          cellComponent={CellComponent}
          columns={columns}
          data={rows}
          mode="static"
        />,
      )

      await expect.element(screen.getByText('second')).toBeVisible()
      expect(screen.getByTestId('custom-cell').elements()).toHaveLength(
        rows.length,
      )
    })
  })
})
