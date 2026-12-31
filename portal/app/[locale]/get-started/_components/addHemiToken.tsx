import { ColumnDef } from '@tanstack/react-table'
import { useHemiTokens } from 'app/[locale]/get-started/_hooks/useHemiTokens'
import { Card } from 'components/card'
import { SearchInput } from 'components/inputText'
import { Table } from 'components/table'
import { Column } from 'components/table/_components/column'
import { Header } from 'components/table/_components/header'
import { useHemi } from 'hooks/useHemi'
import { useNetworks } from 'hooks/useNetworks'
import { ComponentProps, useMemo, useState } from 'react'
import { RemoteChain } from 'types/chain'
import { EvmToken } from 'types/token'
import { useTranslations } from 'use-intl'
import { isAddress, isAddressEqual } from 'viem'

import { NoMatchingTokens } from './noMatchingTokens'
import { Section } from './section'
import {
  TokenTableAddressCell,
  TokenTableL1AddressCell,
} from './tokenTable/addressCell'
import { AddTokenTableButton } from './tokenTable/addTokenButton'
import { TokenTableTokenCell } from './tokenTable/tokenCell'

const PlainColumn = (props: ComponentProps<'td'>) => (
  <Column variant="plain" {...props} />
)

function HemiAddressCell({ token }: { token: EvmToken }) {
  const hemi = useHemi()
  return (
    <TokenTableAddressCell address={token.address} networkName={hemi.name} />
  )
}

type TokenTableColumnsProps = {
  remoteNetworks: RemoteChain[]
  t: ReturnType<typeof useTranslations<'get-started'>>
}

const tokenTableColumns = ({ remoteNetworks, t }: TokenTableColumnsProps) =>
  [
    {
      cell: ({ row }) => <TokenTableTokenCell token={row.original} />,
      header: () => <Header text={t('token')} />,
      id: 'token',
      meta: { width: 200 },
    },
    {
      cell: ({ row }) => (
        <TokenTableL1AddressCell
          remoteNetworks={remoteNetworks}
          token={row.original}
        />
      ),
      header: () => <Header text={t('l1-address')} />,
      id: 'l1-address',
      meta: { width: 147 },
    },
    {
      cell: ({ row }) => <HemiAddressCell token={row.original} />,
      header: () => <Header text={t('l2-address')} />,
      id: 'l2-address',
      meta: { width: 147 },
    },
    {
      cell: ({ row }) => (
        <div className="flex w-full justify-start lg:justify-end">
          <AddTokenTableButton token={row.original} />
        </div>
      ),
      header: () => <Header text={t('action')} />,
      id: 'action',
      meta: { className: 'justify-start lg:justify-end', width: 116 },
    },
  ] satisfies ColumnDef<EvmToken>[]

const filterTokensBySearch = function (tokens: EvmToken[], searchText: string) {
  const trimmed = searchText.trim()
  const query = trimmed.toLowerCase()
  const typedAddress = isAddress(trimmed) ? trimmed : undefined

  return query
    ? tokens.filter(
        token =>
          token.name.toLowerCase().includes(query) ||
          token.symbol.toLowerCase().includes(query) ||
          (typedAddress &&
            isAddress(token.address) &&
            isAddressEqual(token.address, typedAddress)),
      )
    : tokens
}

export const AddHemiToken = function () {
  const t = useTranslations('get-started')
  const { remoteNetworks } = useNetworks()
  const hemiTokens = useHemiTokens()
  const [searchText, setSearchText] = useState('')

  const columns = useMemo(
    () => tokenTableColumns({ remoteNetworks, t }),
    [remoteNetworks, t],
  )

  const tokens = useMemo(
    () => filterTokensBySearch(hemiTokens, searchText),
    [hemiTokens, searchText],
  )

  const showNoMatchingTokens =
    searchText.trim().length > 0 && tokens.length === 0

  const getContent = function () {
    if (showNoMatchingTokens) {
      return <NoMatchingTokens />
    }
    return (
      <Table
        cellComponent={PlainColumn}
        columns={columns}
        containerClassName="flex h-full flex-col"
        data={tokens}
        priorityColumnIdsOnSmall={['action', 'token']}
      />
    )
  }

  return (
    <Section card={false} id="token-addresses" step={{ position: 2 }}>
      <Card>
        <div className="p-4 font-medium lg:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-[332px]">
              <h3 className="text-mid-md font-semibold text-neutral-950">
                {t('add-hemi-tokens')}
              </h3>
              <p className="mt-1 font-normal text-neutral-500">
                {t('add-hemi-tokens-description')}
              </p>
            </div>
            <div className="w-full shrink-0 lg:w-60">
              <SearchInput
                name="search-hemi-tokens"
                onChange={e => setSearchText(e.target.value)}
                onClear={() => setSearchText('')}
                placeholder={t('search-tokens-placeholder')}
                size="xs"
                value={searchText}
              />
            </div>
          </div>
          <div className="mt-6 w-full rounded-xl text-sm font-medium">
            <div className="h-90">{getContent()}</div>
          </div>
        </div>
      </Card>
    </Section>
  )
}
