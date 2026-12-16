import { ConnectWalletsDrawer } from 'components/connectWallets/connectWalletsDrawer'
import en from 'messages/en.json'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

type WalletProps = {
  isOpen: boolean
  onToggle: VoidFunction
}

vi.mock('components/connectWallets/wallets/btcWallet', () => ({
  BtcWallet: ({ isOpen, onToggle }: WalletProps) => (
    <button aria-expanded={isOpen} onClick={onToggle}>
      BTC
    </button>
  ),
}))
vi.mock('components/connectWallets/wallets/evmWallet', () => ({
  EvmWallet: ({ isOpen, onToggle }: WalletProps) => (
    <button aria-expanded={isOpen} onClick={onToggle}>
      EVM
    </button>
  ),
}))

const renderDrawer = (walletType?: 'btc' | 'evm') =>
  render(
    <IntlProvider locale="en" messages={en}>
      <ConnectWalletsDrawer closeDrawer={vi.fn()} walletType={walletType} />
    </IntlProvider>,
  )

describe('ConnectWalletsDrawer', function () {
  it('should open only the BTC wallets when opened on BTC', async function () {
    const screen = await renderDrawer('btc')

    await expect
      .element(screen.getByRole('button', { name: 'BTC' }))
      .toHaveAttribute('aria-expanded', 'true')
    await expect
      .element(screen.getByRole('button', { name: 'EVM' }))
      .toHaveAttribute('aria-expanded', 'false')
  })

  it('should open only the EVM wallets when opened on EVM', async function () {
    const screen = await renderDrawer('evm')

    await expect
      .element(screen.getByRole('button', { name: 'EVM' }))
      .toHaveAttribute('aria-expanded', 'true')
    await expect
      .element(screen.getByRole('button', { name: 'BTC' }))
      .toHaveAttribute('aria-expanded', 'false')
  })

  it('should open both wallet lists when opened without a type', async function () {
    const screen = await renderDrawer()

    await expect
      .element(screen.getByRole('button', { name: 'EVM' }))
      .toHaveAttribute('aria-expanded', 'true')
    await expect
      .element(screen.getByRole('button', { name: 'BTC' }))
      .toHaveAttribute('aria-expanded', 'true')
  })

  it('should toggle only the clicked wallet list', async function () {
    const screen = await renderDrawer('btc')

    await screen.getByRole('button', { name: 'EVM' }).click()

    await expect
      .element(screen.getByRole('button', { name: 'EVM' }))
      .toHaveAttribute('aria-expanded', 'true')
    await expect
      .element(screen.getByRole('button', { name: 'BTC' }))
      .toHaveAttribute('aria-expanded', 'true')
  })
})
