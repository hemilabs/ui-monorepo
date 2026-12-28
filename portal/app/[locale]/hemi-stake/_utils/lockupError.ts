import { maxDays, minDays, step } from './lockCreationTimes'

type LockupErrorMessage = {
  key:
    | 'hemi-stake.form.lockup-increment-warning'
    | 'hemi-stake.form.max-days'
    | 'hemi-stake.form.min-days'
  values: Record<string, number>
}

const noValues: LockupErrorMessage['values'] = {}

type LockupProps = {
  minLocked?: number
  value: number
}

export const getLockupErrorMessage: (
  props: LockupProps,
) => LockupErrorMessage | undefined = function ({
  minLocked = minDays,
  value,
}) {
  if (Number.isNaN(value) || value < minLocked) {
    return { key: 'hemi-stake.form.min-days', values: { days: minLocked } }
  }

  if (value > maxDays) {
    return { key: 'hemi-stake.form.max-days', values: { days: maxDays } }
  }

  if (value % step !== 0 && value !== maxDays) {
    return { key: 'hemi-stake.form.lockup-increment-warning', values: noValues }
  }

  return undefined
}

export const isValidLockup = (props: LockupProps) =>
  getLockupErrorMessage(props) === undefined
