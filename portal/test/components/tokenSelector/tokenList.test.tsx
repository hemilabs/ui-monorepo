import { TokenList } from 'components/tokenSelector/tokenList'
import en from 'messages/en.json'
import { hemiMainnet } from 'networks/hemiMainnet'
import { type ReactNode } from 'react'
import { tokenList } from 'tokenList'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { render, type RenderResult } from 'vitest-browser-react'

const { useTopTokensToHighlight } = vi.hoisted(() => ({
  useTopTokensToHighlight: vi.fn(),
}))

vi.mock('components/cryptoBalance', () => ({ Balance: () => null }))
vi.mock('components/fiatBalance', () => ({ FiatBalance: () => null }))
vi.mock('components/modal', () => ({
  Modal: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('components/tokenLogo', () => ({ TokenLogo: () => null }))
vi.mock('hooks/useTopTokensToHighlight', () => ({ useTopTokensToHighlight }))

const getToken = function (symbol: string) {
  const token = tokenList.tokens.find(
    t => t.chainId === hemiMainnet.id && t.symbol === symbol,
  )
  if (!token) {
    throw new Error(`Token ${symbol} not found on Hemi mainnet`)
  }
  return token
}

const ether = getToken('ETH')
const hemi = getToken('HEMI')
const usdt = getToken('USDT')
const wbtc = getToken('WBTC')
const allTokens = [ether, hemi, usdt, wbtc]

const renderTokenList = async function ({
  topTokens = [],
}: { topTokens?: typeof allTokens } = {}) {
  useTopTokensToHighlight.mockReturnValue({
    isLoading: false,
    sortedTokens: topTokens,
  })
  const closeModal = vi.fn()
  const onSelectToken = vi.fn()
  const screen = await render(
    <IntlProvider locale="en" messages={en}>
      <TokenList
        closeModal={closeModal}
        onSelectToken={onSelectToken}
        tokens={allTokens}
      />
    </IntlProvider>,
  )
  return { closeModal, onSelectToken, screen }
}

const search = (screen: RenderResult, text: string) =>
  screen.getByRole('textbox').fill(text)

const expectOnlyTokens = async function (
  screen: RenderResult,
  names: string[],
) {
  const allNames = allTokens.map(token => token.name)
  await expect
    .poll(() =>
      allNames.filter(name => screen.getByText(name, { exact: true }).query()),
    )
    .toEqual(names)
}

describe('TokenList', function () {
  it('searches tokens by name', async function () {
    const { screen } = await renderTokenList()

    await search(screen, 'stargate')

    await expectOnlyTokens(screen, [usdt.name])
  })

  it('searches tokens by symbol', async function () {
    const { screen } = await renderTokenList()

    await search(screen, 'wbtc')

    await expectOnlyTokens(screen, [wbtc.name])
  })

  it('searches tokens by exact address with a native token in the list', async function () {
    const { screen } = await renderTokenList()

    await search(screen, usdt.address.toLowerCase())

    await expectOnlyTokens(screen, [usdt.name])
  })

  it('does not match a partial address', async function () {
    const { screen } = await renderTokenList()
    const partialAddress = usdt.address.slice(0, 10)

    await search(screen, partialAddress)

    await expect
      .element(screen.getByText(`No results found for ${partialAddress}`))
      .toBeVisible()
    await expectOnlyTokens(screen, [])
  })

  it('selects the only result with the enter key', async function () {
    const { closeModal, onSelectToken, screen } = await renderTokenList()

    await search(screen, 'stargate')
    await expectOnlyTokens(screen, [usdt.name])
    await userEvent.keyboard('{Enter}')

    expect(onSelectToken).toHaveBeenCalledExactlyOnceWith(usdt)
    expect(closeModal).toHaveBeenCalledOnce()
  })

  it('does not select with the enter key when there are more results', async function () {
    const { closeModal, onSelectToken, screen } = await renderTokenList()

    await search(screen, 'h')
    await expectOnlyTokens(screen, [ether.name, hemi.name])
    await userEvent.keyboard('{Enter}')

    expect(onSelectToken).not.toHaveBeenCalled()
    expect(closeModal).not.toHaveBeenCalled()
  })

  it('lists the top tokens first and once in the search results', async function () {
    const { screen } = await renderTokenList({ topTokens: [hemi] })

    await search(screen, 'h')

    await expect
      .poll(() =>
        screen
          .getByRole('listitem')
          .elements()
          .map(
            item =>
              allTokens.find(token => item.textContent?.includes(token.name))
                ?.name,
          ),
      )
      .toEqual([hemi.name, ether.name])
  })

  it('selects a token from the list', async function () {
    const { closeModal, onSelectToken, screen } = await renderTokenList()

    await screen.getByText(wbtc.name).click()

    expect(onSelectToken).toHaveBeenCalledExactlyOnceWith(wbtc)
    expect(closeModal).toHaveBeenCalledOnce()
  })

  it('selects a token from the quick selection', async function () {
    const { closeModal, onSelectToken, screen } = await renderTokenList()

    await screen.getByRole('button', { name: hemi.symbol }).click()

    expect(onSelectToken).toHaveBeenCalledExactlyOnceWith(hemi)
    expect(closeModal).toHaveBeenCalledOnce()
  })

  it('closes without selecting a token', async function () {
    const { closeModal, onSelectToken, screen } = await renderTokenList()
    const closeIcon = screen
      .getByRole('heading', { name: 'Select token' })
      .element().nextElementSibling

    await userEvent.click(closeIcon!)

    expect(closeModal).toHaveBeenCalledOnce()
    expect(onSelectToken).not.toHaveBeenCalled()
  })
})
