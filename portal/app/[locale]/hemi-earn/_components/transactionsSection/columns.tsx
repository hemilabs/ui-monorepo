import { type ColumnDef } from '@tanstack/react-table'
import { DisplayAmount } from 'components/displayAmount'
import { ErrorBoundary } from 'components/errorBoundary'
import { InRelativeTime } from 'components/inRelativeTime'
import { Header } from 'components/table/_components/header'
import { TokenLogo } from 'components/tokenLogo'
import { hemi } from 'hemi-viem'
import { useToken } from 'hooks/useToken'
import Skeleton from 'react-loading-skeleton'
import { type useTranslations } from 'use-intl'
import { formatUnits } from 'viem'

import { useEarnVaults } from '../../_hooks/useEarnVaults'
import { pickEarnRowAmount } from '../../_utils/earnRows'
import { findVaultByAsset } from '../../_utils/vaults'
import { type EarnTransaction } from '../../types'

import { RowActions } from './rowActions'
import { StatusBadge } from './statusBadge'
import { WithdrawStatusCell } from './withdrawStatusCell'

function AmountCell({ transaction }: { transaction: EarnTransaction }) {
  const { data: assetToken, isLoading } = useToken({
    address: transaction.asset,
    chainId: hemi.id,
  })
  const { data: vaults = [], isPending: isVaultsPending } = useEarnVaults()
  const vault =
    transaction.kind === 'REDEEM'
      ? findVaultByAsset(vaults, transaction.asset)
      : undefined

  const { rawAmount, token } = pickEarnRowAmount(transaction, {
    assetToken,
    shareToken: vault?.shareToken,
  })

  if (!token) {
    if (isLoading || isVaultsPending) return <Skeleton className="w-16" />
    return <span className="text-neutral-950">{rawAmount}</span>
  }
  return (
    <ErrorBoundary
      fallback={<span className="text-sm text-neutral-950">-</span>}
    >
      <div className="flex items-center gap-x-1.5 text-neutral-950">
        <TokenLogo size="small" token={token} />
        <DisplayAmount
          amount={formatUnits(BigInt(rawAmount), token.decimals)}
          showSymbol
          showTokenLogo={false}
          token={token}
        />
      </div>
    </ErrorBoundary>
  )
}

type ColumnsContext = {
  t: ReturnType<typeof useTranslations<'hemi-earn.transactions'>>
}

export const buildColumns = ({ t }: ColumnsContext) =>
  [
    {
      cell: ({ row }) => (
        <span className="font-normal text-neutral-500">
          <InRelativeTime timestamp={Number(row.original.requestedAt)} />
        </span>
      ),
      header: () => <Header text={t('column.date')} />,
      id: 'date',
      meta: { className: 'justify-start flex-grow-0', width: 140 },
    },
    {
      cell: ({ row }) => (
        <span className="text-neutral-900">
          {row.original.kind === 'DEPOSIT' ? t('deposit') : t('withdrawal')}
        </span>
      ),
      header: () => <Header text={t('column.type')} />,
      id: 'type',
      meta: { className: 'justify-start flex-grow-0', width: 112 },
    },
    {
      cell: ({ row }) => <AmountCell transaction={row.original} />,
      header: () => <Header text={t('column.amount')} />,
      id: 'amount',
      meta: { className: 'justify-start flex-grow-0', width: 200 },
    },
    {
      cell: ({ row }) =>
        row.original.kind === 'REDEEM' ? (
          <WithdrawStatusCell transaction={row.original} />
        ) : (
          <StatusBadge transaction={row.original} />
        ),
      header: () => <Header text={t('column.status')} />,
      id: 'status',
      // Wide enough for the longest status on one line across locales.
      meta: { className: 'justify-start flex-grow-0', width: 340 },
    },
    {
      cell: ({ row }) => <RowActions transaction={row.original} />,
      header: () => <Header text={t('column.action')} />,
      id: 'actions',
      // Reordered to the front on mobile (hugs the left edge); md+ right-aligns. Wide enough for the CTA labels.
      meta: { className: 'justify-start md:justify-end', width: 180 },
    },
  ] satisfies ColumnDef<EarnTransaction>[]
