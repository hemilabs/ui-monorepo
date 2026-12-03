import { TokenSelector } from 'components/tokenSelector'
import en from 'messages/en.json'
import { hemiMainnet } from 'networks/hemiMainnet'
import { type ReactNode } from 'react'
import { tokenList } from 'tokenList'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const { track } = vi.hoisted(() => ({ track: vi.fn() }))

vi.mock('components/cryptoBalance', () => ({ Balance: () => null }))
vi.mock('components/fiatBalance', () => ({ FiatBalance: () => null }))
vi.mock('components/modal', () => ({
  Modal: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('components/tokenLogo', () => ({ TokenLogo: () => null }))
vi.mock('hooks/useTopTokensToHighlight', () => ({
  useTopTokensToHighlight: () => ({ isLoading: false, sortedTokens: [] }),
}))
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({ track }) }))

const getToken = function (symbol: string) {
  const token = tokenList.tokens.find(
    t => t.chainId === hemiMainnet.id && t.symbol === symbol,
  )
  if (!token) {
    throw new Error(`Token ${symbol} not found on Hemi mainnet`)
  }
  return token
}

const hemi = getToken('HEMI')
const usdt = getToken('USDT')

const renderTokenSelector = async function ({
  disabled = false,
  tokens = [hemi, usdt],
} = {}) {
  const onSelectToken = vi.fn()
  const screen = await render(
    <IntlProvider locale="en" messages={en}>
      <TokenSelector
        disabled={disabled}
        onSelectToken={onSelectToken}
        selectedToken={hemi}
        tokens={tokens}
      />
    </IntlProvider>,
  )
  return { onSelectToken, screen }
}

describe('TokenSelector', function () {
  it('is disabled with fewer than 2 tokens', async function () {
    const { screen } = await renderTokenSelector({ tokens: [hemi] })

    await expect.element(screen.getByRole('button')).toBeDisabled()
  })

  it('is enabled with 2 tokens', async function () {
    const { screen } = await renderTokenSelector()

    await expect.element(screen.getByRole('button')).toBeEnabled()
  })

  it('is disabled when disabled is set', async function () {
    const { screen } = await renderTokenSelector({ disabled: true })

    await expect.element(screen.getByRole('button')).toBeDisabled()
  })

  it('opens the token list on click', async function () {
    const { screen } = await renderTokenSelector()

    await screen.getByRole('button').click()

    await expect
      .element(screen.getByRole('heading', { name: 'Select token' }))
      .toBeVisible()
  })

  it('selects a token and closes the token list', async function () {
    const { onSelectToken, screen } = await renderTokenSelector()
    const heading = screen.getByRole('heading', { name: 'Select token' })

    await screen.getByRole('button').click()
    await screen.getByText(usdt.name).click()

    expect(onSelectToken).toHaveBeenCalledExactlyOnceWith(usdt)
    expect(track).toHaveBeenCalledExactlyOnceWith('select token')
    await expect.poll(() => heading.query()).toBeNull()
  })
})
