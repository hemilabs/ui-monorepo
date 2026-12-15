import { featureFlags } from 'app/featureFlags'
import { lazyWithFallback } from 'components/lazyWithFallback'
import { type Toast } from 'components/toast'
import { ToastLoader } from 'components/toast/toastLoader'
import { useCollectRewardsOperation } from 'context/collectRewardsOperationContext'
import { type ComponentProps, Suspense, useState } from 'react'
import {
  CollectAllRewardsDashboardStatus,
  StakingDashboardStatus,
  UnlockingDashboardStatus,
} from 'types/stakingDashboard'
import { useTranslations } from 'use-intl'

import { useStakingDashboard } from '../_context/stakingDashboardContext'
import {
  type DrawerModes,
  drawerModes,
  useDrawerStakingQueryString,
} from '../_hooks/useDrawerStakingQueryString'

import { StakeReview } from './stakeReview'

const StakeToast = lazyWithFallback(
  () => import('./stakeToast').then(mod => ({ default: mod.StakeToast })),
  <ToastLoader />,
)

const ClaimRewardsFailedToast = lazyWithFallback(
  () =>
    import('./claimRewardsFailedToast').then(mod => ({
      default: mod.ClaimRewardsFailedToast,
    })),
  <ToastLoader />,
)

const ClaimRewardsFailedNotice = function () {
  const { drawerMode } = useDrawerStakingQueryString()
  const { collectRewardsDashboardOperation } = useCollectRewardsOperation()

  const isDrawerOpen = drawerMode === 'claimingRewards'
  const hasFailed =
    collectRewardsDashboardOperation?.status ===
    CollectAllRewardsDashboardStatus.COLLECT_TX_FAILED

  const [prevHasFailed, setPrevHasFailed] = useState(hasFailed)
  const [showToast, setShowToast] = useState(false)

  if (hasFailed !== prevHasFailed) {
    setPrevHasFailed(hasFailed)
    setShowToast(hasFailed && !isDrawerOpen)
  }
  if (showToast && isDrawerOpen) {
    setShowToast(false)
  }

  return showToast ? <ClaimRewardsFailedToast /> : null
}

const SideDrawer = function ({ modes }: { modes: readonly DrawerModes[] }) {
  const { drawerMode, setDrawerQueryString } = useDrawerStakingQueryString()
  const { collectRewardsDashboardOperation } = useCollectRewardsOperation()
  const { stakingDashboardOperation, unlockingDashboardOperation } =
    useStakingDashboard()

  const hasRequiredOperation: Record<
    NonNullable<typeof drawerMode>,
    boolean
  > = {
    claimingRewards: !!collectRewardsDashboardOperation,
    increasingAmount: !!stakingDashboardOperation?.stakingPosition,
    increasingUnlockTime: !!stakingDashboardOperation?.stakingPosition,
    staking: true,
    togglingAutoRelock:
      featureFlags.enableHemiStakeAutoRelock &&
      !!stakingDashboardOperation?.stakingPosition,
    unlocking: !!unlockingDashboardOperation,
  }

  if (
    !drawerMode ||
    !modes.includes(drawerMode) ||
    !hasRequiredOperation[drawerMode]
  ) {
    return null
  }

  return <StakeReview closeDrawer={() => setDrawerQueryString(null)} />
}

const CollectRewardsToast = function () {
  const { collectRewardsDashboardOperation } = useCollectRewardsOperation()
  const t = useTranslations()

  const transactionHash =
    collectRewardsDashboardOperation?.status ===
    CollectAllRewardsDashboardStatus.COLLECT_TX_CONFIRMED
      ? collectRewardsDashboardOperation.transactionHash
      : undefined
  const isConfirmed = transactionHash !== undefined

  const [prevIsConfirmed, setPrevIsConfirmed] = useState(isConfirmed)
  const [showToast, setShowToast] = useState(false)

  if (isConfirmed !== prevIsConfirmed) {
    setPrevIsConfirmed(isConfirmed)
    setShowToast(isConfirmed)
  }

  return showToast && transactionHash ? (
    <StakeToast
      title={t('hemi-stake.claim-rewards-successful')}
      transactionHash={transactionHash}
    />
  ) : null
}

export const ClaimDrawers = () => (
  <>
    <CollectRewardsToast />
    <Suspense>
      <ClaimRewardsFailedNotice />
      <SideDrawer modes={['claimingRewards']} />
    </Suspense>
  </>
)

type Props = {
  stakeToastGoTo?: ComponentProps<typeof Toast>['goTo']
}

export const StakeDrawers = function ({ stakeToastGoTo }: Props) {
  const { stakingDashboardOperation, unlockingDashboardOperation } =
    useStakingDashboard()
  const t = useTranslations()

  const showStakeToast =
    stakingDashboardOperation?.status ===
      StakingDashboardStatus.STAKE_TX_CONFIRMED &&
    stakingDashboardOperation.transactionHash

  const showUnlockToast =
    unlockingDashboardOperation?.status ===
      UnlockingDashboardStatus.UNLOCK_TX_CONFIRMED &&
    unlockingDashboardOperation.transactionHash

  return (
    <>
      {showStakeToast && (
        <StakeToast
          goTo={stakeToastGoTo}
          title={t('hemi-stake.stake-successful')}
          transactionHash={stakingDashboardOperation.transactionHash!}
        />
      )}
      {showUnlockToast && (
        <StakeToast
          title={t('hemi-stake.unlock-successful')}
          transactionHash={unlockingDashboardOperation.transactionHash!}
        />
      )}
      <CollectRewardsToast />
      <Suspense>
        <ClaimRewardsFailedNotice />
        <SideDrawer modes={drawerModes} />
      </Suspense>
    </>
  )
}
