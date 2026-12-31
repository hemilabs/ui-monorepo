import { useScrollFades } from 'hooks/useScrollFades'
import { useLayoutEffect } from 'react'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'

const onMount = { below: '' }

const List = function ({
  height,
  lateChild = false,
  listHeight = 100,
}: {
  height: number
  lateChild?: boolean
  listHeight?: number
}) {
  const { contentRef, fadeAboveRef, fadeBelowRef, onScroll, scrollRef } =
    useScrollFades()
  useLayoutEffect(
    function () {
      onMount.below = fadeBelowRef.current?.style.opacity ?? ''
    },
    [fadeBelowRef],
  )
  return (
    <>
      <div
        onScroll={onScroll}
        ref={scrollRef}
        style={{ height: listHeight, overflowY: 'scroll' }}
      >
        <div ref={contentRef}>
          <div style={{ height }} />
          {lateChild && <div style={{ height: 300 }} />}
        </div>
      </div>
      <div data-fade="above" ref={fadeAboveRef} />
      <div data-fade="below" ref={fadeBelowRef} />
    </>
  )
}

const opacity = (fade: 'above' | 'below') =>
  document.querySelector<HTMLElement>(`[data-fade="${fade}"]`)!.style.opacity

const scrollTo = function (top: number) {
  document.querySelector<HTMLElement>('[style*="overflow-y"]')!.scrollTop = top
}

const nextFrames = () =>
  new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve)),
  )

describe('useScrollFades', function () {
  it('should show the bottom fade when the content overflows', async function () {
    await render(<List height={300} />)
    await expect.poll(() => opacity('below')).toBe('1')
  })

  it('should set the fades before the first paint', async function () {
    onMount.below = ''
    await render(<List height={300} />)
    expect(onMount.below).toBe('1')
  })

  it('should hide the bottom fade after scrolling to the end', async function () {
    await render(<List height={300} />)
    await nextFrames()

    scrollTo(300)

    await expect.poll(() => opacity('below')).toBe('0')
  })

  it('should show the top fade only after scrolling down', async function () {
    await render(<List height={300} />)
    await nextFrames()
    expect(opacity('above')).toBe('0')

    scrollTo(50)
    await expect.poll(() => opacity('above')).toBe('1')

    scrollTo(0)
    await expect.poll(() => opacity('above')).toBe('0')
  })

  it('should hide the bottom fade when the content shrinks', async function () {
    const screen = await render(<List height={300} />)
    await nextFrames()

    await screen.rerender(<List height={50} />)

    await expect.poll(() => opacity('below')).toBe('0')
  })

  it('should show the bottom fade when the content grows', async function () {
    const screen = await render(<List height={50} />)
    await nextFrames()

    await screen.rerender(<List height={300} />)

    await expect.poll(() => opacity('below')).toBe('1')
  })

  it('should show the bottom fade when content mounts later', async function () {
    const screen = await render(<List height={50} />)
    await nextFrames()

    await screen.rerender(<List height={50} lateChild />)

    await expect.poll(() => opacity('below')).toBe('1')
  })

  it('should hide the bottom fade when the list grows', async function () {
    const screen = await render(<List height={150} />)
    await nextFrames()

    await screen.rerender(<List height={150} listHeight={200} />)

    await expect.poll(() => opacity('below')).toBe('0')
  })
})
