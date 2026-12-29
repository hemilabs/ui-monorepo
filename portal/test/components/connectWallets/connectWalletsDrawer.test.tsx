import { ConnectWalletsDrawer } from 'components/connectWallets/connectWalletsDrawer'
import en from 'messages/en.json'
import { act } from 'react'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const evmAccount = vi.hoisted(() => ({ status: 'disconnected' }))
const walletState = vi.hoisted(function () {
  const listeners = new Set<(message: { type: string; uid: string }) => void>()
  return {
    connector: {
      emitter: {
        emit: (type: string) =>
          listeners.forEach(listener => listener({ type, uid: 'wallet' })),
        off: (
          _: string,
          listener: (message: { type: string; uid: string }) => void,
        ) => listeners.delete(listener),
        on: (
          _: string,
          listener: (message: { type: string; uid: string }) => void,
        ) => listeners.add(listener),
      },
      uid: 'wallet',
    },
    disconnect: vi.fn(),
    reset: vi.fn(),
  }
})
const connectors = vi.hoisted(() => [walletState.connector])

vi.mock('btc-wallet/hooks/useAccount', () => ({
  useAccount: () => ({ status: 'disconnected' }),
}))
vi.mock('btc-wallet/hooks/useConnect', () => ({
  useConnect: () => ({ connect: vi.fn() }),
}))
vi.mock('btc-wallet/hooks/useDisconnect', () => ({
  useDisconnect: () => ({ disconnect: vi.fn() }),
}))
vi.mock('components/connectWallets/hooks/useEvmWalletConnect', () => ({
  getEvmWalletState: () => ({ showCheck: true, showInstall: false }),
  useEvmWalletConnect: () => ({ handleConnect: vi.fn() }),
}))
vi.mock('hooks/useAllWallets', () => ({
  useAllWallets: () => ({ btcWallets: [], evmWallets: [] }),
}))
vi.mock('hooks/useBitcoin', () => ({ useBitcoin: () => ({ id: 'bitcoin' }) }))
vi.mock('hooks/useChainIsSupported', () => ({
  useChainIsSupported: () => true,
}))
vi.mock('hooks/useHemi', () => ({ useHemi: () => ({ id: 43111 }) }))
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({ track: vi.fn() }) }))
vi.mock('wagmi', async importOriginal => ({
  ...(await importOriginal()),
  useAccount: () => evmAccount,
  useConnect: () => ({ connectors, reset: walletState.reset }),
  useDisconnect: () => ({ disconnect: walletState.disconnect }),
}))

const getDrawer = (walletType?: 'btc' | 'evm') => (
  <IntlProvider locale="en" messages={en}>
    <ConnectWalletsDrawer closeDrawer={vi.fn()} walletType={walletType} />
  </IntlProvider>
)

const renderDrawer = function (walletType?: 'btc' | 'evm') {
  evmAccount.status = 'disconnected'
  return render(getDrawer(walletType))
}

const getBtcHeader = (screen: Awaited<ReturnType<typeof renderDrawer>>) =>
  screen.getByRole('button', { name: 'Connect your BTC Wallet' })

const getEvmHeader = (screen: Awaited<ReturnType<typeof renderDrawer>>) =>
  screen.getByRole('button', { name: 'Connect your EVM Wallet' })

describe('ConnectWalletsDrawer', function () {
  it('should open only the BTC wallets when opened on BTC', async function () {
    const screen = await renderDrawer('btc')

    await expect
      .element(getBtcHeader(screen))
      .toHaveAttribute('aria-expanded', 'true')
    await expect
      .element(getEvmHeader(screen))
      .toHaveAttribute('aria-expanded', 'false')
  })

  it('should open only the EVM wallets when opened on EVM', async function () {
    const screen = await renderDrawer('evm')

    await expect
      .element(getEvmHeader(screen))
      .toHaveAttribute('aria-expanded', 'true')
    await expect
      .element(getBtcHeader(screen))
      .toHaveAttribute('aria-expanded', 'false')
  })

  it('should open both wallet lists when opened without a type', async function () {
    const screen = await renderDrawer()

    await expect
      .element(getEvmHeader(screen))
      .toHaveAttribute('aria-expanded', 'true')
    await expect
      .element(getBtcHeader(screen))
      .toHaveAttribute('aria-expanded', 'true')
  })

  it('should toggle only the clicked wallet list', async function () {
    const screen = await renderDrawer('btc')

    await getEvmHeader(screen).click()

    await expect
      .element(getEvmHeader(screen))
      .toHaveAttribute('aria-expanded', 'true')
    await expect
      .element(getBtcHeader(screen))
      .toHaveAttribute('aria-expanded', 'true')
  })

  it('should keep an expanded list open after a failed connection', async function () {
    const screen = await renderDrawer('btc')
    await getEvmHeader(screen).click()
    await getBtcHeader(screen).click()

    evmAccount.status = 'connecting'
    await screen.rerender(getDrawer('btc'))
    await expect.element(getEvmHeader(screen)).not.toBeInTheDocument()

    evmAccount.status = 'disconnected'
    await screen.rerender(getDrawer('btc'))

    await expect
      .element(getEvmHeader(screen))
      .toHaveAttribute('aria-expanded', 'true')
    await expect
      .element(getBtcHeader(screen))
      .toHaveAttribute('aria-expanded', 'false')
  })

  it('starts the connecting timeout only after the SDK is ready', async function () {
    const screen = await renderDrawer('evm')
    evmAccount.status = 'connecting'
    await screen.rerender(getDrawer('evm'))
    vi.useFakeTimers()
    try {
      act(() => walletState.connector.emitter.emit('wallet_sdk_starting'))
      act(function () {
        vi.advanceTimersByTime(15_000)
      })
      expect(walletState.disconnect).not.toHaveBeenCalled()
      act(() => walletState.connector.emitter.emit('wallet_sdk_ready'))
      act(function () {
        vi.advanceTimersByTime(10_000)
      })
      expect(walletState.disconnect).toHaveBeenCalledOnce()
      expect(walletState.reset).toHaveBeenCalledOnce()
    } finally {
      vi.useRealTimers()
    }
  })

  it('cancels the starting connector after 60 seconds', async function () {
    const screen = await renderDrawer('evm')
    evmAccount.status = 'connecting'
    await screen.rerender(getDrawer('evm'))
    vi.useFakeTimers()
    try {
      act(() => walletState.connector.emitter.emit('wallet_sdk_starting'))
      act(function () {
        vi.advanceTimersByTime(59_999)
      })
      expect(walletState.disconnect).not.toHaveBeenCalled()
      act(function () {
        vi.advanceTimersByTime(1)
      })
      expect(walletState.disconnect).toHaveBeenCalledExactlyOnceWith({
        connector: walletState.connector,
      })
      expect(walletState.reset).toHaveBeenCalledOnce()
    } finally {
      vi.useRealTimers()
    }
  })
})
