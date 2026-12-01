import { Toast } from 'components/toast'
import en from 'messages/en.json'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import { type ComponentProps } from 'react'
import { MemoryRouter } from 'react-router'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render, type RenderResult } from 'vitest-browser-react'

const title = 'Deposit confirmed'

const tx = { href: 'https://explorer.hemi.xyz/tx/0x01', label: 'View tx' }

type ToastProps = Partial<ComponentProps<typeof Toast>>

const toast = (props: ToastProps) => (
  <IntlProvider locale="en" messages={en}>
    <MemoryRouter>
      <NuqsTestingAdapter>
        <Toast title={title} {...props} />
      </NuqsTestingAdapter>
    </MemoryRouter>
  </IntlProvider>
)

const renderToast = (props: ToastProps = {}) => render(toast(props))

const getTitle = (screen: RenderResult) => screen.getByText(title)

const nextFrame = () => new Promise(requestAnimationFrame)

const nextFrames = () => nextFrame().then(nextFrame)

const withFakeTimers = async function (run: () => Promise<void>) {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })

  try {
    await run()
  } finally {
    vi.useRealTimers()
  }
}

const expectAutoClose = ({
  autoCloseMs,
  delay,
}: {
  autoCloseMs?: number
  delay: number
}) =>
  withFakeTimers(async function () {
    const screen = await renderToast({ autoCloseMs })
    await expect.element(getTitle(screen)).toBeVisible()

    vi.advanceTimersByTime(delay - 1)
    await nextFrames()
    expect(getTitle(screen).query()).not.toBeNull()

    vi.advanceTimersByTime(1)
    await nextFrames()
    expect(getTitle(screen).query()).toBeNull()
  })

const expectStaysOpen = ({
  autoCloseMs,
  nextAutoCloseMs,
}: {
  autoCloseMs: number
  nextAutoCloseMs?: number
}) =>
  withFakeTimers(async function () {
    const screen = await renderToast({ autoCloseMs })
    await expect.element(getTitle(screen)).toBeVisible()

    if (nextAutoCloseMs !== undefined) {
      await screen.rerender(toast({ autoCloseMs: nextAutoCloseMs }))
    }
    vi.advanceTimersByTime(60000)
    await nextFrames()

    expect(getTitle(screen).query()).not.toBeNull()
  })

describe('Toast', function () {
  it('shows the title and the description', async function () {
    const screen = await renderToast({ description: 'Your funds arrived.' })

    await expect.element(getTitle(screen)).toBeVisible()
    await expect.element(screen.getByText('Your funds arrived.')).toBeVisible()
  })

  it('shows the transaction link after the description', async function () {
    const screen = await renderToast({ description: 'Your funds arrived.', tx })

    const link = screen.getByRole('link', { name: tx.label })
    await expect.element(link).toHaveAttribute('href', tx.href)
    await expect.element(link).toHaveAttribute('target', '_blank')
    expect(document.body.textContent).toContain(
      `Your funds arrived.${tx.label}`,
    )
  })

  it('shows the transaction link without a description', async function () {
    const screen = await renderToast({ tx })

    await expect
      .element(screen.getByRole('link', { name: tx.label }))
      .toHaveAttribute('href', tx.href)
  })

  it('shows the go to link', async function () {
    const screen = await renderToast({
      goTo: { href: '/tunnel', label: 'Go to tunnel' },
    })

    await expect
      .element(screen.getByRole('link', { name: 'Go to tunnel' }))
      .toHaveAttribute('href', '/en/tunnel')
  })

  it('closes when the close button is clicked', async function () {
    const screen = await renderToast()

    await screen.getByRole('button', { name: 'Close notification' }).click()

    await expect.poll(() => getTitle(screen).query()).toBeNull()
  })

  it('closes on its own after 10 seconds by default', () =>
    expectAutoClose({ delay: 10000 }))

  it('closes on its own after a custom delay', () =>
    expectAutoClose({ autoCloseMs: 3000, delay: 3000 }))

  it('does not close on its own when the auto close is off', () =>
    expectStaysOpen({ autoCloseMs: 0 }))

  it('cancels the auto close when it is turned off', () =>
    expectStaysOpen({ autoCloseMs: 10000, nextAutoCloseMs: 0 }))

  it('renders in the document body, outside of its parent', async function () {
    const screen = await renderToast()

    await expect.element(getTitle(screen)).toBeVisible()
    expect(screen.container).not.toHaveTextContent(title)
    expect(document.body).toHaveTextContent(title)
  })
})
