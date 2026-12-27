import {
  highSlippageThreshold,
  lowSlippageThreshold,
  maxSlippage,
  veryHighSlippageThreshold,
} from '../_constants/slippage'

export type SlippageLevel = 'high' | 'low' | 'normal' | 'veryHigh'

// Classes must stay literal so Tailwind picks them up. InfoIcon hardcodes its
// fill, so icon targets the path.
export const slippageClassName = {
  high: {
    badge: 'bg-amber-50 text-amber-500',
    icon: '[&>g>path]:fill-amber-500',
    label: 'text-amber-500',
    value: 'text-amber-500',
  },
  low: {
    badge: 'bg-amber-50 text-amber-500',
    icon: '[&>g>path]:fill-amber-500',
    label: 'text-amber-500',
    value: 'text-amber-500',
  },
  normal: {
    badge: '',
    icon: '[&>g>path]:fill-neutral-500',
    label: 'text-neutral-500',
    value: 'text-neutral-900',
  },
  veryHigh: {
    badge: 'bg-rose-50 text-rose-500',
    icon: '[&>g>path]:fill-rose-500',
    label: 'text-rose-500',
    value: 'text-rose-500',
  },
} as const satisfies Record<
  SlippageLevel,
  { badge: string; icon: string; label: string; value: string }
>

// applySlippage throws outside the bps range and runs during render, NaN included,
// since it would reach BigInt() and throw there.
export const clampSlippage = (percent: number) =>
  Number.isNaN(percent) ? 0 : Math.min(Math.max(percent, 0), maxSlippage)

// Retry surfaces outside the vault form have no settings panel, so they replay what the
// failed attempt was signed with; entries predating the field fall back to the default.
export const resolveRetrySlippage = ({
  fallback,
  slippage,
}: {
  fallback: number
  slippage?: number
}) => clampSlippage(slippage ?? fallback)

export const percentToBps = (percent: number) =>
  BigInt(Math.round(percent * 100))

export function getSlippageLevel(percent: number) {
  if (percent > veryHighSlippageThreshold) return 'veryHigh'
  if (percent > highSlippageThreshold) return 'high'
  if (percent < lowSlippageThreshold) return 'low'
  return 'normal'
}

export const needsRiskConfirmation = (level: SlippageLevel) =>
  level === 'high' || level === 'veryHigh'

// Returns the value to keep in the input, or null to reject the keystroke. A lone
// trailing dot is allowed so "1." can be typed on the way to "1.5".
export function sanitizeSlippage(raw: string) {
  if (raw === '') {
    return ''
  }
  const value = raw.replace(',', '.').replace(/^0+(?=\d)/, '')
  if (!/^\d+(\.\d{0,2})?$/.test(value)) {
    return null
  }
  return Number(value) > maxSlippage ? null : value
}
