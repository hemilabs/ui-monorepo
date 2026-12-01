import { Tab, Tabs } from 'components/tabs'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import { type ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { IntlProvider } from 'use-intl'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const renderTabs = (children: ReactNode) =>
  render(
    <IntlProvider locale="en" messages={{}}>
      <MemoryRouter>
        <NuqsTestingAdapter>
          <Tabs>{children}</Tabs>
        </NuqsTestingAdapter>
      </MemoryRouter>
    </IntlProvider>,
  )

describe('Tabs', function () {
  it('renders each tab as an item of a list', async function () {
    const screen = await renderTabs(
      <>
        <Tab onClick={vi.fn()}>Tunnel</Tab>
        <Tab onClick={vi.fn()}>History</Tab>
      </>,
    )

    await expect.element(screen.getByRole('list')).toBeVisible()
    expect(screen.getByRole('listitem').elements()).toHaveLength(2)
  })

  describe('button tab', function () {
    it('calls onClick when clicked', async function () {
      const onClick = vi.fn()
      const screen = await renderTabs(<Tab onClick={onClick}>Tunnel</Tab>)

      await screen.getByRole('button', { name: 'Tunnel' }).click()

      expect(onClick).toHaveBeenCalledOnce()
    })

    it('does not call onClick when selected', async function () {
      const onClick = vi.fn()
      const screen = await renderTabs(
        <Tab onClick={onClick} selected>
          Tunnel
        </Tab>,
      )
      const button = screen.getByRole('button', { name: 'Tunnel' })

      await expect.element(button).toBeEnabled()
      await button.click()

      expect(onClick).not.toHaveBeenCalled()
    })

    it('does not call onClick when disabled', async function () {
      const onClick = vi.fn()
      const screen = await renderTabs(
        <Tab disabled onClick={onClick}>
          Tunnel
        </Tab>,
      )
      const button = screen.getByRole('button', { name: 'Tunnel' })

      await expect.element(button).toBeDisabled()
      await button.click({ force: true })

      expect(onClick).not.toHaveBeenCalled()
    })
  })

  describe('link tab', function () {
    it('links to the localized href', async function () {
      const screen = await renderTabs(<Tab href="/tunnel">Tunnel</Tab>)

      await expect
        .element(screen.getByRole('link', { name: 'Tunnel' }))
        .toHaveAttribute('href', '/en/tunnel')
    })

    it('marks the selected tab as the current page', async function () {
      const screen = await renderTabs(
        <>
          <Tab href="/tunnel" selected>
            Tunnel
          </Tab>
          <Tab href="/history">History</Tab>
        </>,
      )

      await expect
        .element(screen.getByRole('link', { name: 'Tunnel' }))
        .toHaveAttribute('aria-current', 'page')
      await expect
        .element(screen.getByRole('link', { name: 'History' }))
        .not.toHaveAttribute('aria-current')
    })

    it('calls onClick when clicked', async function () {
      const onClick = vi.fn()
      const screen = await renderTabs(
        <Tab href="/tunnel" onClick={onClick}>
          Tunnel
        </Tab>,
      )

      await screen.getByRole('link', { name: 'Tunnel' }).click()

      expect(onClick).toHaveBeenCalledOnce()
    })

    it('does not call onClick when selected', async function () {
      const onClick = vi.fn()
      const screen = await renderTabs(
        <Tab href="/tunnel" onClick={onClick} selected>
          Tunnel
        </Tab>,
      )

      await screen.getByRole('link', { name: 'Tunnel' }).click()

      expect(onClick).not.toHaveBeenCalled()
    })

    it('renders only a disabled button when disabled', async function () {
      const onClick = vi.fn()
      const screen = await renderTabs(
        <Tab disabled href="/tunnel" onClick={onClick}>
          Tunnel
        </Tab>,
      )
      const button = screen.getByRole('button', { name: 'Tunnel' })

      await expect.element(button).toBeDisabled()
      await expect.element(screen.getByRole('link')).not.toBeInTheDocument()
      await button.click({ force: true })

      expect(onClick).not.toHaveBeenCalled()
    })
  })
})
