import { useVirtualizer } from '@tanstack/react-virtual'
import { DatabaseIcon } from 'components/icons/databaseIcon'
import { MultiTokensIcon } from 'components/icons/multiTokensIcon'
import { useHasScrolled } from 'hooks/useHasScrolled'
import { type ReactElement, useRef } from 'react'
import { Token as TokenType } from 'types/token'
import { useTranslations } from 'use-intl'

import { Token } from './token'

type Props = {
  onSelectToken: (token: TokenType) => void
  tokens: TokenType[]
}

type RenderHeaderProps = {
  hasTokens?: boolean
  height: number
  offset: number
  virtualItemStart: number
}

function YourTokensHeader({
  height,
  offset,
  virtualItemStart,
}: RenderHeaderProps) {
  const t = useTranslations('token-selector')
  return (
    <li
      className="absolute left-0 top-0 w-full"
      style={{
        height,
        transform: `translateY(${virtualItemStart + offset}px)`,
      }}
    >
      <div className="flex items-center gap-x-2 px-4 py-3 md:px-6">
        <MultiTokensIcon />
        <h6 className="text-sm font-medium text-neutral-500">
          {t('your-tokens')}
        </h6>
      </div>
    </li>
  )
}

function AllTokensHeader({
  hasTokens,
  height,
  offset,
  virtualItemStart,
}: RenderHeaderProps) {
  const t = useTranslations('token-selector')
  return (
    <li
      className="relative inset-x-0 top-0"
      style={{
        height,
        transform: `translateY(${virtualItemStart + offset}px)`,
      }}
    >
      {hasTokens && (
        <div className="absolute inset-x-0 top-4 h-px border-t border-neutral-300/55" />
      )}
      <div className="flex items-center gap-x-2 px-4 pb-2 pt-9 md:px-6">
        <DatabaseIcon />
        <h6 className="text-sm font-medium text-neutral-500">
          {t('all-tokens')}
        </h6>
      </div>
    </li>
  )
}

const TokenRow = ({
  offset,
  onSelect,
  start,
  token,
}: {
  offset: number
  onSelect: (t: TokenType) => void
  start: number
  token: TokenType
}) => (
  <li
    className="absolute left-1 right-1 top-0 cursor-pointer rounded-lg hover:bg-neutral-100 md:left-3 md:right-3"
    onClick={() => onSelect(token)}
    style={{
      height: '60px',
      transform: `translateY(${start + offset}px)`,
    }}
  >
    <Token token={token} />
  </li>
)

const shouldRenderHeader = ({
  alreadyRendered,
  condition = true,
  isFirst,
  isSearchActive,
}: {
  alreadyRendered: boolean
  condition?: boolean
  isFirst: boolean
  isSearchActive: boolean
}) => !alreadyRendered && isFirst && !isSearchActive && condition

export const List = function ({
  isSearchActive,
  onSelectToken,
  tokens,
  yourTokens,
}: Props & { isSearchActive: boolean } & {
  yourTokens: TokenType[]
}) {
  const parentRef = useRef<HTMLDivElement>(null)

  const { hasScrolled, onScroll } = useHasScrolled()

  const combinedTokens = [...yourTokens, ...tokens]

  const rowVirtualizer = useVirtualizer({
    count: combinedTokens.length,
    estimateSize: () => 60,
    getScrollElement: () => parentRef.current,
    overscan: 5,
  })

  const allTokensHeaderHeight = 64
  const yourTokensHeaderHeight = 40

  const getList = function () {
    const rows: ReactElement[] = []
    const virtualItems = rowVirtualizer.getVirtualItems()
    const hasYourTokens = yourTokens.length > 0

    let hasAddedYourTokensHeader = false
    let hasAddedAllTokensHeader = false

    // Function to calculate the offset based on the headers that have been added
    // This is used to adjust the position of the tokens after the headers
    const getOffset = () =>
      [
        hasAddedYourTokensHeader && yourTokensHeaderHeight,
        hasAddedAllTokensHeader && allTokensHeaderHeight,
      ].reduce((acc: number, val) => acc + (val || 0), 0)

    // eslint-disable-next-line no-restricted-syntax -- virtual row construction updates shared header offsets
    for (let rowIndex = 0; rowIndex < virtualItems.length; rowIndex++) {
      const virtualItem = virtualItems[rowIndex]
      const token = combinedTokens[virtualItem.index]

      const isFirstYourTokens = rowIndex === 0
      const isFirstAllTokens = virtualItem.index === yourTokens.length

      const shouldRenderYourTokensHeader = shouldRenderHeader({
        alreadyRendered: hasAddedYourTokensHeader,
        condition: hasYourTokens,
        isFirst: isFirstYourTokens,
        isSearchActive,
      })
      const shouldRenderAllTokensHeader = shouldRenderHeader({
        alreadyRendered: hasAddedAllTokensHeader,
        isFirst: isFirstAllTokens,
        isSearchActive,
      })

      if (shouldRenderYourTokensHeader) {
        rows.push(
          <YourTokensHeader
            height={yourTokensHeaderHeight}
            key="your_tokens"
            offset={getOffset()}
            virtualItemStart={virtualItem.start}
          />,
        )
        hasAddedYourTokensHeader = true
      }

      if (shouldRenderAllTokensHeader) {
        rows.push(
          <AllTokensHeader
            hasTokens={hasYourTokens}
            height={allTokensHeaderHeight}
            key="all_tokens"
            offset={getOffset()}
            virtualItemStart={virtualItem.start}
          />,
        )
        hasAddedAllTokensHeader = true
      }

      rows.push(
        <TokenRow
          key={virtualItem.index}
          offset={getOffset()}
          onSelect={onSelectToken}
          start={virtualItem.start}
          token={token}
        />,
      )
    }
    return rows
  }

  return (
    <div
      className={`skip-parent-padding-x flex-1 overflow-y-auto bg-white transition-shadow duration-200 ${
        hasScrolled ? 'shadow-md' : ''
      }`}
      onScroll={onScroll}
      ref={parentRef}
    >
      <ul
        className="relative"
        style={{
          height: `${rowVirtualizer.getTotalSize()}px`,
        }}
      >
        {getList()}
      </ul>
    </div>
  )
}
