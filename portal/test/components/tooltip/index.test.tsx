import { Tooltip } from 'components/tooltip'
import { type ComponentProps, type ReactElement, type ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { render, type RenderResult } from 'vitest-browser-react'

const text = 'Tooltip text'

type TooltipProps = Partial<
  Pick<ComponentProps<typeof Tooltip>, 'disabled' | 'text' | 'trigger'>
> & { children?: ReactElement; title?: ReactNode }

const renderTooltip = function ({
  children = <button type="button">Trigger</button>,
  title,
  ...props
}: TooltipProps = {}) {
  const variantProps = title
    ? ({ title, variant: 'rich' } as const)
    : ({ variant: 'simple' } as const)
  return render(
    <>
      <Tooltip text={text} {...variantProps} {...props}>
        {children}
      </Tooltip>
      <button type="button">Outside</button>
    </>,
  )
}

const getTrigger = (screen: RenderResult) => screen.getByText('Trigger')

const getTooltip = (screen: RenderResult) => screen.getByRole('tooltip')

// Hover with dispatched events rather than the real pointer: the popup can open
// under the pointer and close the tooltip from its own mouseleave
const hoverTrigger = (screen: RenderResult) =>
  getTrigger(screen)
    .element()
    .dispatchEvent(
      new MouseEvent('mouseover', {
        bubbles: true,
        relatedTarget: document.body,
      }),
    )

const unhoverTrigger = (screen: RenderResult) =>
  getTrigger(screen)
    .element()
    .dispatchEvent(
      new MouseEvent('mouseout', {
        bubbles: true,
        relatedTarget: screen
          .getByRole('button', { name: 'Outside' })
          .element(),
      }),
    )

// The tooltip is lazy, and a hover on its Suspense fallback is lost once it
// mounts. rc-tooltip marks the wrapper with aria-describedby when it's ready.
const renderLoadedTooltip = async function (props: TooltipProps = {}) {
  const screen = await renderTooltip(props)
  await expect
    .poll(() =>
      getTrigger(screen)
        .element()
        .parentElement?.hasAttribute('aria-describedby'),
    )
    .toBe(true)
  return screen
}

describe('Tooltip', function () {
  it.for([
    ['disabled', { disabled: true }],
    ['the text is null', { text: null }],
    ['the text is undefined', { text: undefined }],
  ] as const)('renders only the children when %s', async function ([, props]) {
    const screen = await renderTooltip(props)

    expect(screen.container.firstElementChild).toBe(
      getTrigger(screen).element(),
    )
  })

  it('shows the text on hover and hides it on unhover', async function () {
    const screen = await renderLoadedTooltip()

    hoverTrigger(screen)

    await expect.element(getTooltip(screen)).toHaveTextContent(text)

    unhoverTrigger(screen)

    await expect.poll(() => getTooltip(screen).query()).toBeNull()
  })

  it('shows the text on focus and hides it on blur', async function () {
    const screen = await renderLoadedTooltip()

    await userEvent.tab()
    await expect.element(getTrigger(screen)).toHaveFocus()

    await expect.element(getTooltip(screen)).toHaveTextContent(text)

    await userEvent.tab()
    await expect
      .element(screen.getByRole('button', { name: 'Outside' }))
      .toHaveFocus()

    await expect.poll(() => getTooltip(screen).query()).toBeNull()
  })

  it('shows the text on click', async function () {
    const screen = await renderLoadedTooltip({
      children: <span>Trigger</span>,
    })

    // A native click, so no pointer move opens it on hover first
    getTrigger(screen)
      .element()
      .dispatchEvent(new MouseEvent('click', { bubbles: true }))

    await expect.element(getTooltip(screen)).toHaveTextContent(text)
  })

  it('shows the title and the text of the rich variant', async function () {
    const screen = await renderLoadedTooltip({ title: 'Title' })

    hoverTrigger(screen)

    await expect.element(getTooltip(screen)).toHaveTextContent(`Title${text}`)
  })

  it('does not show on hover when the trigger leaves it out', async function () {
    const screen = await renderLoadedTooltip({ trigger: ['focus'] })

    hoverTrigger(screen)
    await new Promise(resolve => setTimeout(resolve, 200))

    expect(getTooltip(screen).query()).toBeNull()

    await userEvent.tab()

    await expect.element(getTooltip(screen)).toHaveTextContent(text)
  })
})
