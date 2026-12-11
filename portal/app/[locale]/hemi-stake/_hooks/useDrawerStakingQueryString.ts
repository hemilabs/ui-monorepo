import { parseAsStringLiteral, useQueryState } from 'nuqs'

export const drawerModes = [
  'increasingAmount',
  'increasingUnlockTime',
  'staking',
  'togglingAutoRelock',
  'unlocking',
  'claimingRewards',
] as const
export type DrawerModes = (typeof drawerModes)[number]

export const useDrawerStakingQueryString = function () {
  const [drawerMode, setDrawerMode] = useQueryState(
    'drawerMode',
    parseAsStringLiteral(drawerModes).withOptions({ clearOnDefault: true }),
  )

  const setDrawerQueryString = function (mode: DrawerModes | null) {
    setDrawerMode(mode)
  }

  return {
    drawerMode,
    setDrawerQueryString,
  }
}
