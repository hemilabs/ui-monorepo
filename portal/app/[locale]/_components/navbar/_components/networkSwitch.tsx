import { useWindowSize } from '@hemilabs/react-hooks/useWindowSize'
import { CheckMark } from 'components/icons/checkMark'
import { Chevron } from 'components/icons/chevron'
import { NetworkIcon } from 'components/icons/networkIcon'
import { Menu } from 'components/menu'
import {
  networkTypes,
  type NetworkType,
  useNetworkType,
} from 'hooks/useNetworkType'
import { useUmami } from 'hooks/useUmami'
import { useEffect, useState, Suspense, useRef, ComponentProps } from 'react'
import ReactDOM from 'react-dom'
import { screenBreakpoints } from 'styles'
import { useTranslations } from 'use-intl'

import { IconContainer as DefaultIconContainer } from './iconContainer'
import { ItemLink } from './itemLink'
import { ItemContainer, ItemText, Row } from './navItem'

type Props = Pick<
  ComponentProps<typeof ItemLink>,
  'iconContainer' | 'itemContainer' | 'row'
>

const SwitchUI = function ({
  iconContainer: IconContainer = DefaultIconContainer,
  isOpen = false,
  network,
  row: RowComponent = Row,
}: Omit<Props, 'itemContainer'> & {
  isOpen?: boolean
  network: NetworkType
}) {
  const t = useTranslations('navbar')

  const getNetworkText = () => network[0].toUpperCase() + network.slice(1)

  return (
    <RowComponent>
      <IconContainer
        selected={isOpen}
        selectedClassName="[&_svg>path]:fill-neutral-950"
      >
        <div className="max-md:size-4 md:w-3">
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
    </RowComponent>
  )
}

const NetworkSwitchImpl = function ({
  itemContainer: ContainerComponent = ItemContainer,
  ...props
}: Props) {
  const [networkType, setNetworkType] = useNetworkType()
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const menuContainerRef = useRef<HTMLDivElement>(null)
  const { track } = useUmami()
  const { width } = useWindowSize()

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
    setNetworkType(type)
    // @ts-expect-error Typescript fails to generate the correct string interpolation
    track?.(`nav - ${type === 'mainnet' ? 'testnet' : 'mainnet'} to ${type}`)
    setIsOpen(false)
  }

  const getDropdownPosition = function () {
    if (!menuContainerRef.current) return { left: 0, top: 0 }

    const rect = menuContainerRef.current.getBoundingClientRect()
    // Open just below the trigger so the dropdown does not overlap it.
    const top = rect.bottom + 4
    if (width < screenBreakpoints.md) {
      return {
        // this takes the whole width, so this is the only one that needs "right" set.
        left: '1.25rem',
        right: '1.25rem',
        top,
      }
    }
    return {
      left: rect.left,
      top,
      width: rect.width,
    }
  }

  return (
    <ContainerComponent
      onClick={() => setIsOpen(open => !open)}
      ref={menuContainerRef}
      selected={isOpen}
      selectedClassName="bg-neutral-100"
    >
      <SwitchUI isOpen={isOpen} network={networkType} {...props} />
      {isOpen &&
        document.body &&
        ReactDOM.createPortal(
          <div
            className="absolute z-40 md:fixed"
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
    </ContainerComponent>
  )
}

export const NetworkSwitch = ({
  itemContainer: ContainerComponent = ItemContainer,
  ...props
}: Pick<
  ComponentProps<typeof ItemLink>,
  'iconContainer' | 'itemContainer' | 'row'
>) => (
  // The Switch component is the same for mainnet|testnet, when it is closed
  // except for the selected network. This will depend on the networkType query string
  // When omitted, it defaults to mainnet. I expect the majority of the users to want to be on mainnet,
  // so while the component is loading, we show the mainnet switch. For testnet users, until hydration, it may mean
  // that mainnet will briefly appear selected. I'm choosing this trade-off for a better user experience
  // for mainnet users.
  <Suspense
    fallback={
      <ContainerComponent>
        <SwitchUI network="mainnet" {...props} />
      </ContainerComponent>
    }
  >
    <NetworkSwitchImpl itemContainer={ContainerComponent} {...props} />
  </Suspense>
)
