import { useScrollOnNavigation } from 'app/[locale]/_hooks/useScrollOnNavigation'
import { useRef } from 'react'
import { Link, MemoryRouter, useNavigate } from 'react-router'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'

const Page = function () {
  const navigate = useNavigate()
  const scrollContainer = useRef<HTMLDivElement>(null)
  useScrollOnNavigation(scrollContainer)

  return (
    <>
      <Link to="/page#target">To target</Link>
      <button onClick={() => navigate('/other')} type="button">
        To other
      </button>
      <button
        onClick={() => navigate('/page?tab=manual', { replace: true })}
        type="button"
      >
        Switch tab
      </button>
      <button onClick={() => navigate('/page?txHash=0x1')} type="button">
        Push query
      </button>
      <button onClick={() => navigate(-1)} type="button">
        Back
      </button>
      <div
        data-testid="container"
        ref={scrollContainer}
        style={{ height: 100, overflowY: 'auto' }}
      >
        <div style={{ height: 1000 }} />
        <div id="target">Target</div>
        <div style={{ height: 1000 }} />
      </div>
    </>
  )
}

const renderPage = (initialEntry = '/page') =>
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Page />
    </MemoryRouter>,
  )

const getScrollTop = (screen: Awaited<ReturnType<typeof renderPage>>) =>
  screen.getByTestId('container').element().scrollTop

describe('useScrollOnNavigation', function () {
  it('should scroll the hash target into view', async function () {
    const screen = await renderPage()

    await screen.getByRole('link', { name: 'To target' }).click()

    await expect.poll(() => getScrollTop(screen)).toBe(1000)
  })

  it('should scroll to the hash target each time its link is clicked again', async function () {
    const screen = await renderPage()

    await screen.getByRole('link', { name: 'To target' }).click()
    await expect.poll(() => getScrollTop(screen)).toBe(1000)
    screen.getByTestId('container').element().scrollTop = 0
    await screen.getByRole('link', { name: 'To target' }).click()
    await expect.poll(() => getScrollTop(screen)).toBe(1000)
    // From the third click on, only the location key changes.
    screen.getByTestId('container').element().scrollTop = 0
    await screen.getByRole('link', { name: 'To target' }).click()

    await expect.poll(() => getScrollTop(screen)).toBe(1000)
  })

  it('should scroll to the hash target when the page opens on it', async function () {
    const screen = await renderPage('/page#target')

    await expect.poll(() => getScrollTop(screen)).toBe(1000)
  })

  it('should scroll to the hash target when a link drops the query', async function () {
    const screen = await renderPage('/page?tab=manual#target')
    await expect.poll(() => getScrollTop(screen)).toBe(1000)
    screen.getByTestId('container').element().scrollTop = 0

    await screen.getByRole('link', { name: 'To target' }).click()

    await expect.poll(() => getScrollTop(screen)).toBe(1000)
  })

  it('should leave the scroll alone when going back to a hash', async function () {
    const screen = await renderPage()

    await screen.getByRole('link', { name: 'To target' }).click()
    await expect.poll(() => getScrollTop(screen)).toBe(1000)
    await screen.getByRole('button', { name: 'To other' }).click()
    await expect.poll(() => getScrollTop(screen)).toBe(0)
    screen.getByTestId('container').element().scrollTop = 200
    await screen.getByRole('button', { name: 'Back' }).click()
    // Lets React commit a scroll, if any, before checking it stayed.
    await new Promise(requestAnimationFrame)

    expect(getScrollTop(screen)).toBe(200)
  })

  it('should leave the scroll alone when only the query changes', async function () {
    const screen = await renderPage()

    screen.getByTestId('container').element().scrollTop = 500
    await screen.getByRole('button', { name: 'Switch tab' }).click()
    // Lets React commit a scroll, if any, before checking it stayed.
    await new Promise(requestAnimationFrame)

    expect(getScrollTop(screen)).toBe(500)
  })

  it('should leave the scroll alone when a query is pushed', async function () {
    const screen = await renderPage()

    screen.getByTestId('container').element().scrollTop = 500
    await screen.getByRole('button', { name: 'Push query' }).click()
    // Lets React commit a scroll, if any, before checking it stayed.
    await new Promise(requestAnimationFrame)

    expect(getScrollTop(screen)).toBe(500)
  })

  it('should scroll back to the top without a hash', async function () {
    const screen = await renderPage()

    screen.getByTestId('container').element().scrollTop = 500
    await screen.getByRole('button', { name: 'To other' }).click()

    await expect.poll(() => getScrollTop(screen)).toBe(0)
  })

  it('should leave the scroll alone when going back', async function () {
    const screen = await renderPage()

    await screen.getByRole('button', { name: 'To other' }).click()
    await new Promise(requestAnimationFrame)
    screen.getByTestId('container').element().scrollTop = 500
    await screen.getByRole('button', { name: 'Back' }).click()
    // Lets React commit a scroll, if any, before checking it stayed.
    await new Promise(requestAnimationFrame)

    expect(getScrollTop(screen)).toBe(500)
  })
})
