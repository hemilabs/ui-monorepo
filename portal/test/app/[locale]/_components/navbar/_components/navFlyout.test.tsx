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
})
