import { DataUnavailable } from 'components/dataUnavailable'
import { Table } from 'components/table'
import { TableCard } from 'components/table/tableCard'
import { useTunnelHistory } from 'hooks/useTunnelHistory'
import { useCallback, useMemo } from 'react'
import Skeleton from 'react-loading-skeleton'
import { TunnelOperation } from 'types/tunnel'
import { useTranslations } from 'use-intl'
import {
  isBtcOperation,
  isDeposit,
  isEvmOperation,
  isPendingOperation,
  isWithdraw,
} from 'utils/tunnel'
import { useAccount } from 'wagmi'

import { useTunnelOperation } from '../../_hooks/useTunnelOperation'
import { FilterOptionsContext } from '../_context/filterOptionsContext'

import { buildColumns } from './columns'
import { ConnectWallet } from './connectWallet'
import { NoMatchingTransactions } from './noMatchingTransactions'
import { NoTransactions } from './noTransactions'
import { type FilterOptions } from './topBar'
import { TransactionsLoadError } from './transactionsLoadError'

const useTransactionsHistory = function (filter: FilterOptions) {
  const { deposits, syncStatus, withdrawals } = useTunnelHistory()

  const data = useMemo(
    () =>
      ([] as TunnelOperation[])
        .concat(deposits)
        .concat(withdrawals)
        .filter(
          operation =>
            filter.operation === 'all' ||
            (filter.operation === 'bitcoin' && isBtcOperation(operation)) ||
            (filter.operation === 'ethereum' && isEvmOperation(operation)),
        )
        .filter(
          operation =>
            filter.type === 'all' ||
            (filter.type === 'withdrawals' && isWithdraw(operation)) ||
            (filter.type === 'deposits' && isDeposit(operation)),
        )
        .filter(
          operation =>
            filter.action === 'all' ||
            (filter.action === 'pending' && isPendingOperation(operation)),
        )
        .sort(function (a, b) {
          if (!a.timestamp) {
            return -1
          }
          if (!b.timestamp) {
            return 1
          }

          if (!filter.timeDesc) {
            return a.timestamp - b.timestamp
          }

          return b.timestamp - a.timestamp
        }),
    [deposits, filter, withdrawals],
  )

  return {
    data,
    hasHistory: deposits.length > 0 || withdrawals.length > 0,
    hasLoadError: syncStatus === 'error',
    isSettled: syncStatus === 'finished' || syncStatus === 'error',
    loading: syncStatus === 'syncing',
  }
}

export const TransactionHistory = function ({
  filterOption,
  setFilterOption,
}: {
  filterOption: FilterOptions
  setFilterOption: (filter: FilterOptions) => void
}) {
  const { status } = useAccount()
  const t = useTranslations('tunnel-page.transaction-history')
  const { data, hasHistory, hasLoadError, isSettled, loading } =
    useTransactionsHistory(filterOption)
  const { updateTxHash } = useTunnelOperation()
  const { resyncHistory } = useTunnelHistory()

  const columns = useMemo(
    () => buildColumns({ t, timeDesc: filterOption.timeDesc }),
    [filterOption.timeDesc, t],
  )

  const handleRowClick = useCallback(
    (operation: TunnelOperation) => updateTxHash(operation.transactionHash),
    [updateTxHash],
  )

  const getContent = function () {
    if (status === 'disconnected') {
      return (
        <TableCard>
          <ConnectWallet />
        </TableCard>
      )
    }

    if (status === 'connecting') {
      return (
        <TableCard>
          <Skeleton
            className="block size-full rounded-lg"
            containerClassName="block h-full"
          />
        </TableCard>
      )
    }

    if (isSettled && !hasHistory) {
      return (
        <TableCard>
          {hasLoadError ? (
            <DataUnavailable
              onRetry={resyncHistory}
              title={t('could-not-load-transactions')}
            />
          ) : (
            <NoTransactions />
          )}
        </TableCard>
      )
    }

    return (
      <FilterOptionsContext.Provider value={{ filterOption, setFilterOption }}>
        <div className="flex h-full flex-col gap-y-3">
          {hasLoadError ? (
            <TransactionsLoadError onRetry={resyncHistory} />
          ) : null}
          <Table
            columns={columns}
            containerClassName="flex h-full flex-col"
            data={data}
            fitContainer
            loading={loading}
            onRowClick={handleRowClick}
            placeholder={
              isSettled && data.length === 0 && <NoMatchingTransactions />
            }
            priorityColumnIdsOnSmall={['action', 'status', 'type', 'amount']}
          />
        </div>
      </FilterOptionsContext.Provider>
    )
  }

  return (
    <div className="w-full text-sm font-medium">
      <div className="h-[56dvh] md:min-h-136">{getContent()}</div>
    </div>
  )
}
