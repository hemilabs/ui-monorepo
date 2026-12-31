import { ColumnDef } from '@tanstack/react-table'
import { featureFlags } from 'app/featureFlags'
import { DataUnavailable } from 'components/dataUnavailable'
import { ErrorBoundary } from 'components/errorBoundary'
import { Table } from 'components/table'
import { Header } from 'components/table/_components/header'
import { TableCard } from 'components/table/tableCard'
import { useMemo } from 'react'
import Skeleton from 'react-loading-skeleton'
import {
  type StakingPosition,
  StakingPositionStatus,
} from 'types/stakingDashboard'
import { useTranslations } from 'use-intl'
import { walletIsConnected } from 'utils/wallet'
import { useAccount } from 'wagmi'

import { Amount } from '../amount'
import { RewardsDisplay } from '../rewardsDisplay'

import { AutoRelockBadge } from './autoRelockBadge'
import { HeroBanner } from './heroBanner'
import { LockupTime } from './lockupTime'
import { NoPositionStaked } from './noPositionStaked'
import { PositionActions } from './positionActions'
import { type StakeTableFilterOptions } from './stakeTableFilter'
import { VotingPower } from './votingPower'

type StakingColumnsProps = {
  t: ReturnType<typeof useTranslations<'hemi-stake'>>
}

const cellClassName = 'justify-start px-2'

const allStakingColumns = ({ t }: StakingColumnsProps) =>
  [
    {
      cell: ({ row }) => (
        <div className="flex items-center justify-center gap-x-2">
          <ErrorBoundary
            fallback={<span className="text-sm text-neutral-950">-</span>}
          >
            <Amount operation={row.original} />
          </ErrorBoundary>
        </div>
      ),
      header: () => <Header text={t('table.locked-amount')} />,
      id: 'locked-amount',
      meta: { className: cellClassName, width: 120 },
    },
    {
      cell({ row }) {
        const { autoRelock, effectiveLockEnd, lockTime, status } = row.original
        return (
          <ErrorBoundary
            fallback={<span className="text-sm text-neutral-950">-</span>}
          >
            <LockupTime
              autoRelock={autoRelock}
              effectiveLockEnd={effectiveLockEnd}
              lockTime={lockTime}
              status={status}
            />
          </ErrorBoundary>
        )
      },
      header: () => <Header text={t('table.lockup')} />,
      id: 'lockup',
      meta: { className: cellClassName, width: 80 },
    },
    {
      cell({ row }) {
        const { amount, tokenId } = row.original
        return (
          <div className="flex items-center gap-x-2">
            <VotingPower amount={amount} tokenId={tokenId} />
          </div>
        )
      },
      header: () => <Header text={t('voting-power')} />,
      id: 'voting-power',
      meta: { className: cellClassName, width: 120 },
    },
    {
      cell: ({ row }) => <RewardsDisplay tokenId={row.original.tokenId} />,
      header: () => <Header text={t('table.rewards')} />,
      id: 'rewards',
      meta: { className: cellClassName, width: 96 },
    },
    {
      cell: ({ row }) => <AutoRelockBadge enabled={row.original.autoRelock} />,
      header: () => <Header text={t('table.auto-relock')} />,
      id: 'auto-relock',
      meta: { className: cellClassName, width: 80 },
    },
    {
      cell: ({ row }) => <PositionActions row={row} />,
      header: () => <Header text={t('table.action')} />,
      id: 'action',
      meta: { className: `${cellClassName} lg:justify-end`, width: 160 },
    },
  ] satisfies ColumnDef<StakingPosition>[]

const stakingColumns = ({
  filter,
  ...props
}: StakingColumnsProps & { filter: StakeTableFilterOptions }) =>
  allStakingColumns(props).filter(function (column) {
    if (filter === StakingPositionStatus.WITHDRAWN) {
      return column.id !== 'auto-relock' && column.id !== 'voting-power'
    }
    return featureFlags.enableHemiStakeAutoRelock || column.id !== 'auto-relock'
  })

type Props = {
  data: StakingPosition[] | undefined
  filter?: StakeTableFilterOptions
  isError: boolean
  loading: boolean
  onRetry: VoidFunction
}

export function StakeTable({
  data,
  filter = 'active',
  isError,
  loading,
  onRetry,
}: Props) {
  const t = useTranslations('hemi-stake')
  const { status } = useAccount()

  const cols = useMemo(() => stakingColumns({ filter, t }), [filter, t])

  const table = (
    <Table
      columns={cols}
      containerClassName="flex h-full flex-col"
      data={data}
      loading={loading}
      mode="static"
      priorityColumnIdsOnSmall={['action']}
    />
  )

  const getContent = function () {
    if (!walletIsConnected(status)) {
      return (
        <TableCard>
          <HeroBanner />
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

    if (data?.length) {
      return table
    }

    if (isError) {
      return (
        <TableCard>
          <DataUnavailable
            onRetry={onRetry}
            title={t('table.could-not-load-positions')}
          />
        </TableCard>
      )
    }

    if (loading) {
      return table
    }

    return (
      <TableCard>
        <NoPositionStaked filter={filter} />
      </TableCard>
    )
  }

  return (
    <div className="w-full text-sm font-medium">
      <div className="h-[56dvh] md:min-h-136">{getContent()}</div>
    </div>
  )
}
