import { Toggle } from 'components/toggle'
import { type ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const ariaLabel = 'Auto relock'

type ToggleProps = Partial<ComponentProps<typeof Toggle>>

const toggle = (props: ToggleProps) => (
  <Toggle
    ariaLabel={ariaLabel}
    checked={false}
    id="toggle"
    onCheckedChange={vi.fn()}
    {...props}
  />
)

const renderToggle = (props: ToggleProps = {}) => render(toggle(props))

describe('Toggle', function () {
  it('is a switch named by its aria label', async function () {
    const screen = await renderToggle()

    await expect
      .element(screen.getByRole('switch', { name: ariaLabel }))
      .toBeVisible()
  })

  it('reflects a new checked value from the parent', async function () {
    const screen = await renderToggle()
    const toggleSwitch = screen.getByRole('switch')

    await expect.element(toggleSwitch).not.toBeChecked()

    await screen.rerender(toggle({ checked: true }))

    await expect.element(toggleSwitch).toBeChecked()

    await screen.rerender(toggle({ checked: false }))

    await expect.element(toggleSwitch).not.toBeChecked()
  })

  it.for([
    [false, true],
    [true, false],
  ])(
    'calls onCheckedChange when clicked while checked is %s',
    async function ([checked, expected]) {
      const onCheckedChange = vi.fn()
      const screen = await renderToggle({ checked, onCheckedChange })

      await screen.getByRole('switch').click()

      expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(expected)
    },
  )

  it('leaves the checked state to the parent', async function () {
    const onCheckedChange = vi.fn()
    const screen = await renderToggle({ onCheckedChange })
    const toggleSwitch = screen.getByRole('switch')

    await toggleSwitch.click()

    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true)
    await expect.element(toggleSwitch).not.toBeChecked()
  })

  it('toggles with the space key', async function () {
    const onCheckedChange = vi.fn()
    const screen = await renderToggle({ onCheckedChange })

    await userEvent.tab()
    await expect.element(screen.getByRole('switch')).toHaveFocus()
    await userEvent.keyboard(' ')

    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true)
  })

  it('does not submit the form with the enter key', async function () {
    const onSubmit = vi.fn(e => e.preventDefault())
    const screen = await render(
      <form onSubmit={onSubmit}>
        {toggle({})}
        <button type="submit">Submit</button>
      </form>,
    )

    await userEvent.tab()
    await expect.element(screen.getByRole('switch')).toHaveFocus()
    await userEvent.keyboard('{Enter}')

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('does not call onCheckedChange when disabled', async function () {
    const onCheckedChange = vi.fn()
    const screen = await renderToggle({ disabled: true, onCheckedChange })
    const toggleSwitch = screen.getByRole('switch')

    await expect.element(toggleSwitch).toBeDisabled()
    await toggleSwitch.click({ force: true })

    expect(onCheckedChange).not.toHaveBeenCalled()
  })

  it('toggles from a label pointing at its id', async function () {
    const onCheckedChange = vi.fn()
    const screen = await render(
      <>
        <label htmlFor="custom-address">Custom address</label>
        {toggle({ id: 'custom-address', onCheckedChange })}
      </>,
    )

    await screen.getByText('Custom address').click()

    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true)
  })
})
