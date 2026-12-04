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
  top: Math.max(0, Math.min(trigger.top, viewportHeight - panelHeight - gap)),
})
