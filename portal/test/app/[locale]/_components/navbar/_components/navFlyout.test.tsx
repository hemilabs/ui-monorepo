import { NavFlyout } from 'app/[locale]/_components/navbar/_components/navFlyout'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const setViewportHeight = (value: number) =>
  Object.defineProperty(window, 'innerHeight', { configurable: true, value })

const renderFlyout = () =>
  render(
    <NavFlyout icon={null} text="Open">
      <p>Panel content</p>
    </NavFlyout>,
  )

describe('NavFlyout', function () {
  it.each(['scroll', 'resize'])(
    'should close on window %s',
    async function (eventName) {
      const screen = await renderFlyout()

      await screen.getByText('Open').click()
      await expect.element(screen.getByText('Panel content')).toBeVisible()

      window.dispatchEvent(new Event(eventName))

      await expect
        .element(screen.getByText('Panel content'))
        .not.toBeInTheDocument()
    },
  )

  it('should stay open when the panel itself scrolls', async function () {
    const screen = await renderFlyout()

    await screen.getByText('Open').click()
    const panel = screen.getByText('Panel content')
    await expect.element(panel).toBeVisible()

    panel.element().parentElement!.dispatchEvent(new Event('scroll'))
    // Lets React commit a close, if any, before checking it stayed open.
    await new Promise(requestAnimationFrame)

    await expect.element(panel).toBeVisible()
  })

  it('should measure the full panel height when reopened in a taller window', async function () {
    const original = Object.getOwnPropertyDescriptor(window, 'innerHeight')!
    try {
      const screen = await render(
        <>
          <div style={{ height: 300 }} />
          <NavFlyout icon={null} text="Open">
            <p style={{ height: 590, margin: 0 }}>Tall content</p>
          </NavFlyout>
        </>,
      )

      setViewportHeight(100)
      await screen.getByText('Open').click()
      await expect.element(screen.getByText('Tall content')).toBeInTheDocument()
      await screen.getByText('Open').click()
      await expect
        .element(screen.getByText('Tall content'))
        .not.toBeInTheDocument()

      setViewportHeight(600)
      await screen.getByText('Open').click()

      await expect
        .poll(
          () =>
            screen.getByText('Tall content').element().parentElement!.style.top,
        )
        .toBe('8px')
    } finally {
      Object.defineProperty(window, 'innerHeight', original)
    }
  })

  it('should close when content rendered as a function calls close', async function () {
    const screen = await render(
      <NavFlyout icon={null} text="Open">
        {close => (
          <button onClick={close} type="button">
            Done
          </button>
        )}
      </NavFlyout>,
    )

    await screen.getByText('Open').click()
    await expect.element(screen.getByText('Done')).toBeVisible()
    // Native click: a locator click would scroll the page, and scrolling closes it.
    ;(screen.getByText('Done').element() as HTMLElement).click()

    await expect.element(screen.getByText('Done')).not.toBeInTheDocument()
  })

  it('should keep the Escape that closes it from reaching keyup listeners', async function () {
    const onKeyUp = vi.fn()
    document.addEventListener('keyup', onKeyUp)
    try {
      const screen = await renderFlyout()

      screen.getByRole('button', { name: 'Open' }).element().focus()
      await userEvent.keyboard('{Enter}')
      await expect.element(screen.getByText('Panel content')).toBeVisible()

      await userEvent.keyboard('{Escape}')

      await expect
        .element(screen.getByText('Panel content'))
        .not.toBeInTheDocument()
      expect(onKeyUp).not.toHaveBeenCalledWith(
        expect.objectContaining({ key: 'Escape' }),
      )
    } finally {
      document.removeEventListener('keyup', onKeyUp)
    }
  })
})
