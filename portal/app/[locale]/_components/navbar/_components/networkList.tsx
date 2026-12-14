import { type NetworkType, networkTypes } from 'hooks/useNetworkType'

import { useSelectNetwork } from '../_hooks/useSelectNetwork'

import { MenuList, OptionRow } from './menuList'

export const NetworkList = function () {
  const { networkType, selectNetwork } = useSelectNetwork()

  const onClick = function (type: NetworkType) {
    if (type !== networkType) {
      selectNetwork(type)
    }
  }

  return (
    <MenuList>
      {networkTypes.map(type => (
        <OptionRow
          key={type}
          label={type}
          onClick={() => onClick(type)}
          selected={networkType === type}
        />
      ))}
    </MenuList>
  )
}
