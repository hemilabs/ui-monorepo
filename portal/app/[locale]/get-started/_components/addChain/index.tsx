import * as Sentry from '@sentry/react'
import { useMutation } from '@tanstack/react-query'
import { UnexpectedError } from 'components/unexpectedError'
import { useDrawerContext } from 'hooks/useDrawerContext'
import { useIsConnectedToExpectedNetwork } from 'hooks/useIsConnectedToExpectedNetwork'
import { useUmami } from 'hooks/useUmami'
import { hemiMainnet } from 'networks/hemiMainnet'
import { hemiTestnet } from 'networks/hemiTestnet'
import { sepolia } from 'networks/sepolia'
import { useEffect, useState } from 'react'
import { isUserRejection } from 'utils/isUserRejection'
import { Chain } from 'viem'
import { useAccount, useWalletClient } from 'wagmi'

import { useChainAdded } from '../../_hooks/useChainAdded'

import { Container } from './container'

type Props = { chain: Chain; children: React.ReactNode }

export const AddChain = function ({ chain, children }: Props) {
  const { isConnected } = useAccount()
  const [isChainAdded, setIsChainAdded] = useChainAdded(chain)
  const { openDrawer } = useDrawerContext()
  const isConnectedToChain = useIsConnectedToExpectedNetwork(chain.id)
  const { enabled, track } = useUmami()
  const { data: walletClient } = useWalletClient()
  const [unexpectedError, setUnexpectedError] = useState(false)

  const { isPending, mutate: addChain } = useMutation({
    mutationFn(c: Chain) {
      if (!walletClient) {
        throw new Error('Wallet client is not ready')
      }
      return walletClient.addChain({ chain: c })
    },
    mutationKey: ['add-chain-mutation', chain.id],
    onError(error) {
      if (!isUserRejection(error)) {
        setUnexpectedError(true)
        Sentry.captureException(error)
      }
    },
    onMutate() {
      setUnexpectedError(false)
    },
    onSuccess() {
      setIsChainAdded(true)
      if (!enabled) {
        return
      }
      switch (chain.id) {
        case sepolia.id:
          track('add to wallet - sepolia')
          break
        case hemiMainnet.id:
          track('add to wallet - hemi mainnet')
          break
        case hemiTestnet.id:
          track('add to wallet - hemi sepolia')
          break
      }
    },
  })

  useEffect(
    function addChainIfConnected() {
      if (isConnectedToChain) {
        setIsChainAdded(true)
      }
    },
    [isConnectedToChain, setIsChainAdded],
  )

  const onClick = function () {
    if (isPending) {
      return
    }
    if (!isConnected) {
      openDrawer?.()
      return
    }
    if (!isChainAdded && !isConnectedToChain) {
      addChain(chain)
    }
  }

  return (
    <Container
      className={
        isConnected && (isChainAdded || isConnectedToChain)
          ? ''
          : isPending
            ? 'cursor-default'
            : 'cursor-pointer hover:bg-neutral-50'
      }
      onClick={onClick}
    >
      {children}
      <UnexpectedError show={unexpectedError} />
    </Container>
  )
}
