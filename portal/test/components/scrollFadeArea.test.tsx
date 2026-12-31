import { ScrollFadeArea } from 'components/scrollFadeArea'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'

// Tailwind isn't loaded in tests, so the layout classes the area relies on are defined here
const layout = `
  .absolute { position: absolute }
  .flex { display: flex }
  .flex-1 { flex: 1 1 0% }
  .flex-col { flex-direction: column }
  .min-h-0 { min-height: 0 }
  .overflow-y-auto { overflow-y: auto }
  .relative { position: relative }
`

const renderArea = () =>
  render(
    <>
      <style>{layout}</style>
      <div style={{ display: 'flex', flexDirection: 'column', height: 100 }}>
        <ScrollFadeArea>
          <div style={{ height: 300 }} />
        </ScrollFadeArea>
      </div>
    </>,
  )

const fades = function () {
  const [above, below] = Array.from(
    document.querySelectorAll<HTMLElement>('[aria-hidden]'),
  )
  return { above: above.style.opacity, below: below.style.opacity }
}

describe('ScrollFadeArea', function () {
  it('should fade the edges that have more to scroll', async function () {
    await renderArea()
    expect(fades()).toEqual({ above: '0', below: '1' })

    document.querySelector<HTMLElement>('.overflow-y-auto')!.scrollTop = 300

    await expect.poll(fades).toEqual({ above: '1', below: '0' })
  })
})
