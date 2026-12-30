import en from 'messages/en.json'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { useAccount, useConnect } from 'wagmi'

vi.mock('btc-wallet/hooks/useAccount', () => ({
  useAccount: () => ({ status: 'disconnected' }),
}))
vi.mock('btc-wallet/hooks/useConfig', () => ({
  useConfig: () => ({ connectors: [] }),
}))
vi.mock('btc-wallet/hooks/useConnect', () => ({
  useConnect: () => ({ connect: vi.fn() }),
}))
vi.mock('btc-wallet/hooks/useDisconnect', () => ({
  useDisconnect: () => ({ disconnect: vi.fn() }),
}))
vi.mock('hooks/useBitcoin', () => ({ useBitcoin: () => ({ id: 'bitcoin' }) }))
vi.mock('hooks/useChainIsSupported', () => ({
  useChainIsSupported: () => true,
}))
vi.mock('hooks/useHemi', () => ({ useHemi: () => ({ id: 43111 }) }))
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({ track: vi.fn() }) }))

const inspectConnectors = vi.fn()
const inspectStatus = vi.fn()

function WalletProbe() {
  const { connectors } = useConnect()
  const { status } = useAccount()
  inspectConnectors(connectors)
  inspectStatus(status)
  return null
}

describe('EVM wallet initialization', function () {
  it('uses wagmi discovery without starting wallet SDKs on load or drawer open', async function () {
    const storageWrites = vi.spyOn(Storage.prototype, 'setItem')
    const indexedDbOpen = vi.spyOn(indexedDB, 'open')
    let accounts: string[] = []
    const listeners = new Map<string, (value?: unknown) => void>()
    const metaMask = {
      on: vi.fn((event, listener) => listeners.set(event, listener)),
      removeListener: vi.fn(event => listeners.delete(event)),
      request: vi.fn(async function ({ method }) {
        if (method === 'eth_accounts') {
          return accounts
        }
        return new Promise(() => undefined)
      }),
    }
    const rabby = {
      on: vi.fn(),
      removeListener: vi.fn(),
      request: vi.fn(async () => []),
    }
    function announceWallets() {
      ;[
        { name: 'MetaMask', provider: metaMask, rdns: 'io.metamask' },
        { name: 'Rabby Wallet', provider: rabby, rdns: 'io.rabby' },
      ].forEach(function ({ name, provider, rdns }) {
        window.dispatchEvent(
          new CustomEvent('eip6963:announceProvider', {
            detail: {
              info: { icon: 'data:image/svg+xml,', name, rdns, uuid: rdns },
              provider,
            },
          }),
        )
      })
    }
    window.addEventListener('eip6963:requestProvider', announceWallets)
    const { EvmWalletContext } = await import('context/evmWalletContext')
    const { ConnectWalletsDrawer } =
      await import('components/connectWallets/connectWalletsDrawer')
    window.removeEventListener('eip6963:requestProvider', announceWallets)

    const screen = await render(
      <IntlProvider locale="en" messages={en}>
        <EvmWalletContext>
          <WalletProbe />
        </EvmWalletContext>
      </IntlProvider>,
    )
    await vi.waitFor(() =>
      expect(inspectStatus).toHaveBeenLastCalledWith('disconnected'),
    )
    accounts = ['0x0000000000000000000000000000000000000001']
    listeners.get('connect')?.({ chainId: '0x1' })
    await vi.waitFor(() =>
      expect(inspectStatus).toHaveBeenLastCalledWith('connected'),
    )
    accounts = []
    listeners.get('disconnect')?.()
    await vi.waitFor(() =>
      expect(inspectStatus).toHaveBeenLastCalledWith('disconnected'),
    )

    await screen.rerender(
      <IntlProvider locale="en" messages={en}>
        <EvmWalletContext>
          <WalletProbe />
          <ConnectWalletsDrawer closeDrawer={vi.fn()} walletType="evm" />
        </EvmWalletContext>
      </IntlProvider>,
    )
    await expect
      .element(screen.getByRole('button', { name: 'MetaMask' }))
      .toBeVisible()
    expect(
      storageWrites.mock.calls.filter(([key]) => !key.startsWith('wagmi.')),
    ).toEqual([])
    expect(indexedDbOpen).not.toHaveBeenCalled()
    expect(
      inspectConnectors.mock.lastCall?.[0].filter(
        connector => connector.id === 'walletConnect',
      ),
    ).toHaveLength(1)

    metaMask.request.mockClear()
    rabby.on.mockClear()
    rabby.request.mockClear()
    await screen.getByRole('button', { name: 'MetaMask' }).click()
    await vi.waitFor(() => expect(metaMask.request).toHaveBeenCalled())
    expect(rabby.on).not.toHaveBeenCalled()
    expect(rabby.request).not.toHaveBeenCalled()
    storageWrites.mockRestore()
    indexedDbOpen.mockRestore()
  })
})
