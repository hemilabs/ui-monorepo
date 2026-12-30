import { WalletQRCodeView } from 'components/connectWallets/walletQRCodeView'
import en from 'messages/en.json'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const connectAsync = vi.hoisted(() => vi.fn(() => new Promise(() => undefined)))
const startWalletSdk = vi.hoisted(() => vi.fn())
const wagmi = vi.hoisted(() => ({
  config: {},
  connectors: [
    {
      disconnect: vi.fn(),
      emitter: { off: vi.fn(), on: vi.fn() },
      id: 'walletConnect',
      uid: 'walletConnect',
    },
  ],
  reset: vi.fn(),
}))

vi.mock('utils/deferConnector', () => ({ startWalletSdk }))
vi.mock('wagmi', () => ({
  useConfig: () => wagmi.config,
  useConnect: () => ({ ...wagmi, connectAsync }),
}))
vi.mock('wagmi/actions', () => ({ getConnections: () => [] }))

const renderView = () =>
  render(
    <IntlProvider locale="en" messages={en}>
      <WalletQRCodeView
        onBack={vi.fn()}
        wallet={{
          id: 'walletConnect',
          installed: false,
          name: 'WalletConnect',
        }}
      />
    </IntlProvider>,
  )

describe('WalletQRCodeView', function () {
  it('connects once the SDK has loaded', async function () {
    const sdkLoad = Promise.withResolvers<void>()
    startWalletSdk.mockReturnValueOnce(sdkLoad.promise)
    await renderView()
    expect(connectAsync).not.toHaveBeenCalled()
    sdkLoad.resolve()
    await expect.poll(() => connectAsync.mock.calls.length).toBe(1)
  })

  it('does not connect if the user leaves while the SDK is loading', async function () {
    const sdkLoad = Promise.withResolvers<void>()
    startWalletSdk.mockReturnValueOnce(sdkLoad.promise)
    const screen = await renderView()
    await screen.unmount()
    sdkLoad.resolve()
    await new Promise(resolve => setTimeout(resolve))
    expect(startWalletSdk).toHaveBeenCalledOnce()
    expect(connectAsync).not.toHaveBeenCalled()
  })
})
