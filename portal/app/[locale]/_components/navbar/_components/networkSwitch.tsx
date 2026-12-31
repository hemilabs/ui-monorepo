import { CheckMark } from 'components/icons/checkMark'
import { Chevron } from 'components/icons/chevron'
import { NetworkIcon } from 'components/icons/networkIcon'
import { Menu } from 'components/menu'
import { networkTypes, type NetworkType } from 'hooks/useNetworkType'
import { useEffect, useState, Suspense, useRef } from 'react'
import ReactDOM from 'react-dom'
import { useTranslations } from 'use-intl'

import { useSelectNetwork } from '../_hooks/useSelectNetwork'

import { IconContainer } from './iconContainer'
import { ItemContainer, ItemText, Row } from './navItem'

const SwitchUI = function ({
  isOpen = false,
  network,
}: {
  isOpen?: boolean
  network: NetworkType
}) {
  const t = useTranslations('navbar')

  const getNetworkText = () => network[0].toUpperCase() + network.slice(1)

  return (
    <Row>
      <IconContainer
        selected={isOpen}
        selectedClassName="[&_svg>path]:fill-neutral-950"
      >
        <div className="w-3">
          <NetworkIcon />
        </div>
      </IconContainer>
      <ItemText
        selected={isOpen}
        selectedClassName="text-neutral-950"
        text={t('network')}
      />
      <div className="ml-auto flex items-center gap-x-1">
        <ItemText
          selected={isOpen}
          selectedClassName="text-neutral-950"
          text={getNetworkText()}
        />
        <Chevron.Bottom />
      </div>
    </Row>
  )
}

const NetworkSwitchImpl = function () {
  const { networkType, selectNetwork: setNetwork } = useSelectNetwork()
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const menuContainerRef = useRef<HTMLDivElement>(null)

  useEffect(
    function closeOnPressOutsideOrScroll() {
      if (!isOpen) {
        return undefined
      }
      const closeOnPressOutside = function (e: Event) {
        const target = e.target as Node
        if (
          dropdownRef.current?.contains(target) ||
          menuContainerRef.current?.contains(target)
        ) {
          return
        }
        setIsOpen(false)
      }
      const close = () => setIsOpen(false)
      document.addEventListener('mousedown', closeOnPressOutside, true)
      document.addEventListener('touchstart', closeOnPressOutside, true)
      window.addEventListener('scroll', close, true)
      return function () {
        document.removeEventListener('mousedown', closeOnPressOutside, true)
        document.removeEventListener('touchstart', closeOnPressOutside, true)
        window.removeEventListener('scroll', close, true)
      }
    },
    [isOpen],
  )

  const selectNetwork = function (type: NetworkType) {
    setNetwork(type)
    setIsOpen(false)
  }

  const getDropdownPosition = function () {
    if (!menuContainerRef.current) return { left: 0, top: 0 }

    const rect = menuContainerRef.current.getBoundingClientRect()
    // Open just below the trigger so the dropdown does not overlap it.
    const top = rect.bottom + 4
    return {
      left: rect.left,
      top,
      width: rect.width,
    }
  }

  return (
    <ItemContainer
      onClick={() => setIsOpen(open => !open)}
      ref={menuContainerRef}
      selected={isOpen}
      selectedClassName="bg-neutral-100"
    >
      <SwitchUI isOpen={isOpen} network={networkType} />
      {isOpen &&
        document.body &&
        ReactDOM.createPortal(
          <div
            className="fixed z-40"
            onMouseDown={e => e.stopPropagation()}
            onTouchStart={e => e.stopPropagation()}
            ref={dropdownRef}
            style={getDropdownPosition()}
          >
            <Menu
              items={networkTypes.map(function (type) {
                const selected = type === networkType
                return {
                  content: (
                    <button
                      className={`flex w-full items-center gap-x-2 ${
                        selected ? 'text-neutral-950' : ''
                      }`}
                      disabled={selected}
                      key={type}
                      onClick={function (e) {
                        e.stopPropagation()
                        selectNetwork(type)
                      }}
                    >
                      <div className={selected ? 'block' : 'invisible'}>
                        <CheckMark />
                      </div>
                      <span className="capitalize">{type}</span>
                    </button>
                  ),
                  id: type,
                }
              })}
            />
          </div>,
          document.body,
        )}
    </ItemContainer>
  )
}

export const NetworkSwitch = () => (
  // The Switch component is the same for mainnet|testnet, when it is closed
  // except for the selected network. This will depend on the networkType query string
  // When omitted, it defaults to mainnet. I expect the majority of the users to want to be on mainnet,
  // so while the component is loading, we show the mainnet switch. For testnet users, until hydration, it may mean
  // that mainnet will briefly appear selected. I'm choosing this trade-off for a better user experience
  // for mainnet users.
  <Suspense
    fallback={
      <ItemContainer>
        <SwitchUI network="mainnet" />
      </ItemContainer>
    }
  >
    <NetworkSwitchImpl />
  </Suspense>
)
