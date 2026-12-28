import { useContext } from 'react'

import { BtcWalletContext } from '../context/btcWalletContext'

export const useConfig = function () {
  const config = useContext(BtcWalletContext)
  if (!config) {
    throw new Error('provider not found')
  }
  return config
}
