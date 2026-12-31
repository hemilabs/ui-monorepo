const gap = 8

type Props = {
  panelHeight: number
  trigger: Pick<DOMRect, 'right' | 'top'>
  viewportHeight: number
}

export const getFlyoutPosition = ({
  panelHeight,
  trigger,
  viewportHeight,
}: Props) => ({
  left: trigger.right + gap,
  maxHeight: viewportHeight - gap * 2,
  top: Math.max(gap, Math.min(trigger.top, viewportHeight - panelHeight - gap)),
})
