import { EvmWallet } from 'components/connectWallets/wallets/evmWallet'
import en from 'messages/en.json'
import { createContext, useContext, useState } from 'react'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const WalletContext = createContext({})

const { captureException, connect, disconnect, reset } = vi.hoisted(() => ({
  captureException: vi.fn(),
  connect: vi.fn(),
  disconnect: vi.fn(),
  reset: vi.fn(),
}))

vi.mock('@sentry/react', () => ({ captureException }))
vi.mock('hooks/useAllWallets', () => ({
  useAllWallets: () => ({
    evmWallets: [
      {
        connector: { id: 'metamask', type: 'injected' },
        id: 'metamask',
        installed: true,
        name: 'MetaMask',
      },
    ],
  }),
}))
vi.mock('hooks/useChainIsSupported', () => ({
  useChainIsSupported: () => false,
}))
vi.mock('hooks/useHemi', () => ({
  useHemi: () => ({ id: 743111 }),
}))
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({}) }))
vi.mock('components/connectWallets/walletQRCodeView', () => ({
  WalletQRCodeView: () => null,
}))
vi.mock('wagmi', async importOriginal => ({
  ...(await importOriginal()),
  useAccount: () => useContext(WalletContext),
  useConnect: () => useContext(WalletContext),
  useConnections: () => [],
  useDisconnect: () => ({
    disconnect,
    disconnectAsync: disconnect,
  }),
}))

const Wallet = function () {
  const [status, setStatus] = useState('disconnected')

  return (
    <WalletContext.Provider
      value={{
        async connectAsync(options) {
          setStatus('connecting')
          try {
            return await connect(options)
          } finally {
            setStatus('disconnected')
          }
        },
        connectors: [],
        reset,
        status,
      }}
    >
      <EvmWallet />
    </WalletContext.Provider>
  )
}

describe('EvmWallet', function () {
  it('keeps injected connection errors through connecting and allows a silent rejected retry', async function () {
    const first = Promise.withResolvers()
    const second = Promise.withResolvers()
    connect
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
    const screen = await render(
      <IntlProvider locale="en" messages={en}>
        <Wallet />
      </IntlProvider>,
    )
    const wallet = screen.getByRole('button', { exact: true, name: 'MetaMask' })
    const walletElement = wallet.element()

    await wallet.click()
    await expect.element(walletElement).not.toBeVisible()

    const error = new Error('Injected provider unavailable')
    first.reject(error)

    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(en.common['unexpected-error'])
    expect(captureException).toHaveBeenCalledExactlyOnceWith(error)
    await expect.element(wallet).toBeVisible()

    await wallet.click()
    await expect.element(walletElement).not.toBeVisible()
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()
    second.reject({ code: 4001 })

    await expect.element(wallet).toBeVisible()
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()
    expect(connect).toHaveBeenCalledTimes(2)
    expect(captureException).toHaveBeenCalledTimes(1)
  })
})
