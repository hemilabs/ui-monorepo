import { getFlyoutPosition } from 'app/[locale]/_components/navbar/_utils/flyoutPosition'
import { describe, expect, it } from 'vitest'

const trigger = { right: 216, top: 300 }

describe('getFlyoutPosition', function () {
  it('should open to the right of the trigger, aligned to its top', function () {
    expect(
      getFlyoutPosition({ panelHeight: 400, trigger, viewportHeight: 900 }),
    ).toEqual({ left: 224, maxHeight: 884, top: 300 })
  })

  it('should move up so the panel ends inside the viewport', function () {
    expect(
      getFlyoutPosition({ panelHeight: 400, trigger, viewportHeight: 600 }),
    ).toEqual({ left: 224, maxHeight: 584, top: 192 })
  })

  it('should fit a panel taller than the viewport inside it', function () {
    expect(
      getFlyoutPosition({ panelHeight: 800, trigger, viewportHeight: 600 }),
    ).toEqual({ left: 224, maxHeight: 584, top: 8 })
  })
})
