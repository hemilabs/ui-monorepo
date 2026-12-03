import { useOnClickOutside } from '@hemilabs/react-hooks/useOnClickOutside'
import { useWindowSize } from '@hemilabs/react-hooks/useWindowSize'
import { Row } from '@tanstack/react-table'
import { featureFlags } from 'app/featureFlags'
import { Tooltip } from 'components/tooltip'
import { useFormat } from 'hooks/useFormat'
import { useHemiToken } from 'hooks/useHemiToken'
import { useMenuKeyboard } from 'hooks/useMenuKeyboard'
import {
  ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import {
  type StakingPosition,
  StakingPositionStatus,
} from 'types/stakingDashboard'
import { useTranslations } from 'use-intl'
import { type Address, formatUnits, isAddressEqual } from 'viem'
import { useAccount } from 'wagmi'

import { useStakingDashboard } from '../../_context/stakingDashboardContext'
import { useDrawerStakingQueryString } from '../../_hooks/useDrawerStakingQueryString'
import { useIsOperatingPosition } from '../../_hooks/usePositionOperation'
import { AutoRelockIcon } from '../../_icons/autoRelockIcon'
import { PlusIcon } from '../../_icons/plusIcon'
import { canEnableAutoRelock } from '../../_utils/autoRelockEligibility'
import {
  getExtensionAvailableAt,
  getUnlockInfo,
  minDays,
} from '../../_utils/lockCreationTimes'

import { ActionButton } from './actionButton'

type ActionItemProps = {
  enabled?: boolean
  icon: ReactNode
  label: string
  onClick?: VoidFunction
  tooltip?: string
}

const ActionItem = function ({
  enabled = true,
  icon,
  label,
  onClick,
  tooltip,
}: ActionItemProps) {
  const tooltipId = useId()
  return (
    <Tooltip
      placement="bottom"
      text={tooltip}
      trigger={['hover', 'focus']}
      variant="simple"
    >
      <>
        <button
          aria-describedby={tooltip ? tooltipId : undefined}
          aria-disabled={!enabled}
          className={`flex w-full items-center gap-2 rounded px-3 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 ${
            enabled
              ? 'cursor-pointer hover:bg-neutral-50 hover:text-neutral-950'
              : 'cursor-default [&>*]:opacity-50'
          }`}
          onClick={enabled ? onClick : undefined}
          type="button"
        >
          {icon}
          <span>{label}</span>
        </button>
        {tooltip && (
          <span className="sr-only" id={tooltipId}>
            {tooltip}
          </span>
        )}
      </>
    </Tooltip>
  )
}

const AutoRelockActionItem = function ({
  autoRelock,
  enabled,
  onClick,
  tooltip,
}: {
  autoRelock: boolean
  enabled: boolean
  onClick: VoidFunction
  tooltip?: string
}) {
  const t = useTranslations('hemi-stake')
  if (!featureFlags.enableHemiStakeAutoRelock) {
    return null
  }
  return (
    <ActionItem
      enabled={enabled}
      icon={<AutoRelockIcon />}
      label={t(
        autoRelock ? 'table.disable-auto-relock' : 'table.enable-auto-relock',
      )}
      onClick={onClick}
      tooltip={tooltip}
    />
  )
}

type Props = {
  row: Row<StakingPosition>
}

export function ActionCell({ row }: Props) {
  const t = useTranslations('hemi-stake')
  const { formatDate } = useFormat()
  const { chainId, decimals, symbol } = useHemiToken()
  const [isOpen, setIsOpen] = useState(false)
  const buttonRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  useOnClickOutside(function (event) {
    if (!triggerRef.current?.contains(event.target as Node)) {
      setIsOpen(false)
    }
  }, menuRef)
  const [menuPosition, setMenuPosition] = useState({ left: 0, top: 0 })
  const { height: viewportHeight, width: viewportWidth } = useWindowSize()
  const { startStakingDashboardOperation } = useStakingDashboard()
  const { setDrawerQueryString } = useDrawerStakingQueryString()

  const {
    amount,
    autoRelock,
    effectiveLockEnd,
    forfeitable,
    owner,
    status,
    tokenId,
    transferable,
  } = row.original
  const { address } = useAccount()
  const isOperating = useIsOperatingPosition({ chainId, tokenId })

  const MENU_OFFSET = 4

  useLayoutEffect(
    function calcMenuPosition() {
      if (isOpen && buttonRef.current) {
        const rect = buttonRef.current.getBoundingClientRect()
        const menuHeight = menuRef.current?.offsetHeight ?? 0
        const menuWidth = menuRef.current?.offsetWidth ?? 0
        const spaceBelow = viewportHeight - rect.bottom

        // Detect if menu should open upward
        const shouldFlip = spaceBelow < menuHeight + MENU_OFFSET

        // Detect if button is too far left (priority column on mobile)
        const isNearLeftEdge = rect.left < menuWidth / 2

        // If near the left edge, align menu to the left of the button
        // Otherwise, align to the right as before
        let leftPosition = isNearLeftEdge
          ? rect.left + MENU_OFFSET
          : rect.right - menuWidth

        // Ensure the menu doesn't go off screen to the right
        if (leftPosition + menuWidth > viewportWidth) {
          leftPosition = viewportWidth - menuWidth - MENU_OFFSET
        }

        // Ensure the menu doesn't go off screen to the left
        if (leftPosition < MENU_OFFSET) {
          leftPosition = MENU_OFFSET
        }

        setMenuPosition({
          left: leftPosition,
          top: shouldFlip
            ? rect.top - menuHeight - MENU_OFFSET
            : rect.bottom + MENU_OFFSET,
        })
      }
    },
    [isOpen, viewportWidth, viewportHeight],
  )

  useEffect(
    function closeMenuWhenScrolling() {
      if (isOpen) {
        const handleScroll = () => setIsOpen(false)

        window.addEventListener('scroll', handleScroll, true)

        return () => window.removeEventListener('scroll', handleScroll, true)
      }
      return undefined
    },
    [isOpen],
  )

  const { closeAndFocusTrigger, onBlur, onKeyDown } = useMenuKeyboard({
    isOpen,
    menuRef,
    setIsOpen,
    triggerRef,
  })

  const { currentTimeInSeconds, timeRemainingSeconds, unlockTime } =
    getUnlockInfo({
      unlockTime: effectiveLockEnd,
    })
  const extensionAvailableAt = getExtensionAvailableAt(unlockTime)
  const canExtend = currentTimeInSeconds >= extensionAvailableAt

  function handleIncreaseAmount() {
    closeAndFocusTrigger()
    startStakingDashboardOperation({
      input: '0',
      stakingPosition: {
        amount,
        tokenId,
      },
    })
    setDrawerQueryString('increasingAmount')
  }

  function handleIncreaseUnlockTime() {
    closeAndFocusTrigger()
    startStakingDashboardOperation({
      input: formatUnits(amount, decimals),
      inputDays: minDays.toString(),
      lockupDays: minDays,
      stakingPosition: {
        amount,
        effectiveLockEnd,
        tokenId,
      },
    })
    setDrawerQueryString('increasingUnlockTime')
  }

  const isActive = status === StakingPositionStatus.ACTIVE
  const isWalletOwner = !!address && isAddressEqual(owner as Address, address)
  const canOperate = isWalletOwner && timeRemainingSeconds > 0 && !isOperating
  const canAutoRelock =
    canOperate &&
    isActive &&
    (autoRelock ||
      canEnableAutoRelock({
        effectiveLockEnd,
        forfeitable,
        now: currentTimeInSeconds,
        transferable,
      }))

  function handleToggleAutoRelock() {
    closeAndFocusTrigger()
    startStakingDashboardOperation({
      autoRelock,
      stakingPosition: {
        amount,
        effectiveLockEnd,
        tokenId,
        transferable,
      },
    })
    setDrawerQueryString('togglingAutoRelock')
  }

  const operatingTooltip = isOperating
    ? t('table.transaction-in-progress')
    : undefined

  const getAddTimeTooltip = function () {
    if (isOperating) {
      return t('table.transaction-in-progress')
    }
    if (canExtend) {
      return undefined
    }
    return t('table.add-time-available-on', {
      date: formatDate(new Date(extensionAvailableAt * 1000)),
    })
  }

  return (
    <div
      className="relative"
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      ref={buttonRef}
    >
      <ActionButton
        isOpen={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        ref={triggerRef}
      />
      {isOpen &&
        createPortal(
          <div
            className="fixed z-10 min-w-64 cursor-pointer rounded-lg bg-white p-1 text-sm font-medium text-neutral-700 shadow-lg"
            ref={menuRef}
            style={{ left: menuPosition.left, top: menuPosition.top }}
          >
            <ActionItem
              enabled={canOperate}
              icon={<PlusIcon />}
              label={t('table.add-liquidity-to-lockup', { symbol })}
              onClick={handleIncreaseAmount}
              tooltip={operatingTooltip}
            />
            <ActionItem
              enabled={canOperate && canExtend}
              icon={<PlusIcon />}
              label={t('table.add-time-to-lockup')}
              onClick={handleIncreaseUnlockTime}
              tooltip={getAddTimeTooltip()}
            />
            <AutoRelockActionItem
              autoRelock={autoRelock}
              enabled={canAutoRelock}
              onClick={handleToggleAutoRelock}
              tooltip={operatingTooltip}
            />
          </div>,
          document.body,
        )}
    </div>
  )
}
