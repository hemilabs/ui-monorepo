import { Toast } from 'components/toast'
import { usePathname } from 'i18n/navigation'
import { useTranslations } from 'use-intl'

export const ClaimRewardsFailedToast = function () {
  const t = useTranslations('hemi-stake.claim-rewards-failed')
  const pathname = usePathname()
  return (
    <Toast
      // The toast is the way back to the failed claim's drawer, so it stays until dismissed
      autoCloseMs={0}
      description={t('description')}
      goTo={{
        href: {
          pathname,
          query: { drawerMode: 'claimingRewards' },
        },
        label: t('view-details'),
      }}
      title={t('title')}
      variant="error"
    />
  )
}
