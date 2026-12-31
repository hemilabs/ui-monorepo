import { DataUnavailable } from 'components/dataUnavailable'
import { Table } from 'components/table'
import { TableCard } from 'components/table/tableCard'
import { TransactionsLoadError } from 'components/transactionsLoadError'
import { useTunnelHistory } from 'hooks/useTunnelHistory'
import { useUmami } from 'hooks/useUmami'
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
  const { dispatch, history } = useTunnelHistory()
  const { track } = useUmami()

  const onRetry = function () {
    const failedChainIds = new Set(
      [...history.deposits, ...history.withdrawals]
        .filter(chain => chain.status === 'error')
        .map(chain => chain.chainId),
    )
    failedChainIds.forEach(chainId =>
      dispatch({ payload: { chainId }, type: 'sync' }),
    )
    track?.('txn refresh')
  }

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
              onRetry={onRetry}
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
            <TransactionsLoadError
              heading={t('could-not-load-all-transactions')}
              onRetry={onRetry}
            />
          ) : null}
          <Table
            columns={columns}
            containerClassName="flex min-h-0 flex-1 flex-col"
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
