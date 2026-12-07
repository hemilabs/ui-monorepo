import { WarningBox } from 'components/warningBox'
import en from 'messages/en.json'
import { type ComponentProps } from 'react'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { render, type RenderResult } from 'vitest-browser-react'

const heading = 'Use at your own risk'
const subheading = 'Hemi bears no responsibility'

type WarningBoxProps = Partial<ComponentProps<typeof WarningBox>>

const renderWarningBox = (props: WarningBoxProps = {}) =>
  render(
    <IntlProvider locale="en" messages={en}>
      <WarningBox subheading={subheading} {...props} />
    </IntlProvider>,
  )

const getCloseButton = (screen: RenderResult) =>
  screen.getByRole('button', { name: 'Close warning' })

const getIcons = (screen: RenderResult) =>
  screen.container.querySelectorAll('svg')

const CustomIcon = (props: ComponentProps<'svg'>) => (
  <svg aria-label="Custom icon" role="img" {...props} />
)

describe('WarningBox', function () {
  it('renders the heading and the subheading', async function () {
    const screen = await renderWarningBox({ heading })

    await expect.element(screen.getByText(heading)).toBeVisible()
    await expect.element(screen.getByText(subheading)).toBeVisible()
  })

  it('renders a rich subheading without a heading', async function () {
    const screen = await renderWarningBox({
      subheading: (
        <>
          Read the <a href="https://docs.hemi.xyz">docs</a>
        </>
      ),
    })

    await expect
      .element(screen.getByRole('link', { name: 'docs' }))
      .toBeVisible()
  })

  it('renders the children', async function () {
    const screen = await renderWarningBox({
      children: <button type="button">Retry</button>,
    })

    await expect
      .element(screen.getByRole('button', { name: 'Retry' }))
      .toBeVisible()
  })

  it.for([
    ['with a heading', { heading }],
    ['without a heading', {}],
  ] as const)(
    'renders no close button without onClose %s',
    async function ([, props]) {
      const screen = await renderWarningBox(props)

      await expect.element(getCloseButton(screen)).not.toBeInTheDocument()
      expect(getIcons(screen)).toHaveLength(1)
    },
  )

  it.for([
    ['with a heading', { heading }],
    ['without a heading', {}],
  ] as const)(
    'calls onClose when the close button is clicked %s',
    async function ([, props]) {
      const onClose = vi.fn()
      const screen = await renderWarningBox({ ...props, onClose })

      await userEvent.click(getCloseButton(screen))

      expect(onClose).toHaveBeenCalledOnce()
    },
  )

  it.for([
    ['with a heading', { heading }],
    ['without a heading', {}],
  ] as const)(
    'calls onClose when the close button is activated with the keyboard %s',
    async function ([, props]) {
      const onClose = vi.fn()
      const screen = await renderWarningBox({ ...props, onClose })

      await userEvent.tab()

      await expect.element(getCloseButton(screen)).toHaveFocus()

      await userEvent.keyboard('{Enter}')

      expect(onClose).toHaveBeenCalledOnce()
    },
  )

  it.for([
    ['with a heading', { heading }],
    ['without a heading', {}],
  ] as const)('renders a custom icon %s', async function ([, props]) {
    const screen = await renderWarningBox({ ...props, icon: CustomIcon })

    await expect
      .element(screen.getByRole('img', { name: 'Custom icon' }))
      .toBeVisible()
    expect(getIcons(screen)).toHaveLength(1)
  })
})
