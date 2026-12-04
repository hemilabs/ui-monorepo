import { NavFlyout } from 'app/[locale]/_components/navbar/_components/navFlyout'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'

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
})
