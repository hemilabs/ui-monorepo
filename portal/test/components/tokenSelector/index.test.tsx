import { TokenSelector } from 'components/tokenSelector'
import en from 'messages/en.json'
import { type ReactNode } from 'react'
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

const hemi = {
  address: '0x99e3dE3817F6081B2568208337ef83295b7f591D',
  chainId: 43111,
  decimals: 18,
  name: 'Hemi',
  symbol: 'HEMI',
}
const usdt = {
  address: '0xbB0D083fb1be0A9f6157ec484b6C79E0A4e31C2e',
  chainId: 43111,
  decimals: 6,
  name: 'Tether USD',
  symbol: 'USDT',
}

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
