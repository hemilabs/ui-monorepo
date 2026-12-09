import { LazyConnectEvmWallet } from 'components/lazyConnectEvmWallet'
import { SubmitWhenConnectedToChain } from 'components/submitWhenConnectedToChain'
import en from 'messages/en.json'
import { type FormEvent } from 'react'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render, type RenderResult } from 'vitest-browser-react'
import { type UseAccountReturnType } from 'wagmi'

const {
  captureException,
  chainId,
  switchChain,
  useAccount,
  useIsConnectedToExpectedNetwork,
} = vi.hoisted(() => ({
  captureException: vi.fn(),
  chainId: 743111,
  switchChain: vi.fn(),
  useAccount: vi.fn(),
  useIsConnectedToExpectedNetwork: vi.fn(),
}))

vi.mock('@sentry/react', () => ({ captureException }))
vi.mock('hooks/useChain', () => ({
  useChain: (id: number) =>
    id === chainId ? { name: 'Hemi Sepolia' } : undefined,
}))
vi.mock('hooks/useIsConnectedToExpectedNetwork', () => ({
  useIsConnectedToExpectedNetwork,
}))
vi.mock('hooks/useSwitchChain', () => ({
  useSwitchChain: () => ({ switchChain }),
}))
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({}) }))
vi.mock('wagmi', () => ({ useAccount }))

const defaultConnectText = 'Connect your EVM Wallet'
const submitText = 'Submit'
const switchChainText = 'Connect to Hemi Sepolia'

type Status = UseAccountReturnType['status']

type RenderProps = {
  connectedToChain: boolean
  connectWalletText?: string
  status: Status
}

const renderSubmit = async function ({
  connectedToChain,
  connectWalletText,
  status,
}: RenderProps) {
  useAccount.mockReturnValue({ status })
  useIsConnectedToExpectedNetwork.mockImplementation(
    (id: number) => id === chainId && connectedToChain,
  )
  const onSubmit = vi.fn((e: FormEvent) => e.preventDefault())
  return {
    onSubmit,
    screen: await render(
      <IntlProvider locale="en" messages={en}>
        <form onSubmit={onSubmit}>
          <SubmitWhenConnectedToChain
            chainId={chainId}
            connectWalletText={connectWalletText}
            submitButton={<button type="submit">{submitText}</button>}
          />
        </form>
      </IntlProvider>,
    ),
  }
}

const getConnectButton = (screen: RenderResult, name = defaultConnectText) =>
  screen.getByRole('button', { name })

const getSubmitButton = (screen: RenderResult) =>
  screen.getByRole('button', { name: submitText })

const getSwitchChainButton = (screen: RenderResult) =>
  screen.getByRole('button', { name: switchChainText })

const loadConnectButton = async function () {
  const screen = await render(
    <IntlProvider locale="en" messages={en}>
      <LazyConnectEvmWallet />
    </IntlProvider>,
  )
  await expect.element(getConnectButton(screen)).toBeVisible()
  await screen.unmount()
}

describe('SubmitWhenConnectedToChain', function () {
  it.for<Status>(['connected', 'reconnecting'])(
    'shows the submit button when the wallet is %s to the expected chain',
    async function (status) {
      await loadConnectButton()
      const { screen } = await renderSubmit({ connectedToChain: true, status })

      await expect.element(getSubmitButton(screen)).toBeVisible()
      await expect.element(getSwitchChainButton(screen)).not.toBeInTheDocument()
      await expect.element(getConnectButton(screen)).not.toBeInTheDocument()
    },
  )

  it.for<Status>(['connected', 'reconnecting'])(
    'shows the switch chain button when the wallet is %s to another chain',
    async function (status) {
      await loadConnectButton()
      const { screen } = await renderSubmit({ connectedToChain: false, status })

      await expect.element(getSwitchChainButton(screen)).toBeVisible()
      await expect.element(getSubmitButton(screen)).not.toBeInTheDocument()
      await expect.element(getConnectButton(screen)).not.toBeInTheDocument()
    },
  )

  it('switches to the expected chain without submitting the form', async function () {
    const { onSubmit, screen } = await renderSubmit({
      connectedToChain: false,
      status: 'connected',
    })

    await getSwitchChainButton(screen).click()

    expect(switchChain).toHaveBeenCalledExactlyOnceWith(
      { chainId },
      { onError: expect.any(Function) },
    )
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('shows and logs async switch failures and clears the error on retry', async function () {
    const error = new Error('Switch failed')
    switchChain.mockImplementationOnce(function (_, { onError }) {
      queueMicrotask(() => onError(error))
    })
    const { screen } = await renderSubmit({
      connectedToChain: false,
      status: 'connected',
    })

    await getSwitchChainButton(screen).click()

    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(en.common['unexpected-error'])
    expect(captureException).toHaveBeenCalledExactlyOnceWith(error)

    await getSwitchChainButton(screen).click()
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()
  })

  it('keeps switch rejections silent', async function () {
    switchChain.mockImplementationOnce(function (_, { onError }) {
      queueMicrotask(() => onError({ code: 4001 }))
    })
    const { screen } = await renderSubmit({
      connectedToChain: false,
      status: 'connected',
    })

    await getSwitchChainButton(screen).click()

    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()
    expect(captureException).not.toHaveBeenCalled()
  })

  it.for<[Status, boolean]>([
    ['connecting', true],
    ['disconnected', true],
    ['disconnected', false],
  ])(
    'shows the connect wallet button when the wallet is %s and connected to chain is %s',
    async function ([status, connectedToChain]) {
      const { screen } = await renderSubmit({ connectedToChain, status })

      await expect.element(getConnectButton(screen)).toBeVisible()
      await expect.element(getSubmitButton(screen)).not.toBeInTheDocument()
      await expect.element(getSwitchChainButton(screen)).not.toBeInTheDocument()
    },
  )

  it('shows the custom connect wallet text', async function () {
    const { screen } = await renderSubmit({
      connectedToChain: false,
      connectWalletText: 'Connect to deposit',
      status: 'disconnected',
    })

    await expect
      .element(getConnectButton(screen, 'Connect to deposit'))
      .toBeVisible()
    await expect.element(getConnectButton(screen)).not.toBeInTheDocument()
  })
})
