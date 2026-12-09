import * as Sentry from '@sentry/react'
import { Button, ButtonSize } from 'components/button'
import { LazyConnectEvmWallet } from 'components/lazyConnectEvmWallet'
import { UnexpectedError } from 'components/unexpectedError'
import { useChain } from 'hooks/useChain'
import { useIsConnectedToExpectedNetwork } from 'hooks/useIsConnectedToExpectedNetwork'
import { useSwitchChain } from 'hooks/useSwitchChain'
import { useState } from 'react'
import { RemoteChain } from 'types/chain'
import { useTranslations } from 'use-intl'
import { isUserRejection } from 'utils/isUserRejection'
import { walletIsConnected } from 'utils/wallet'
import { useAccount } from 'wagmi'

type Props = {
  chainId: RemoteChain['id']
  connectWalletText?: string
  submitButton: React.ReactNode
  submitButtonSize?: ButtonSize
}

export const SubmitWhenConnectedToChain = function ({
  chainId,
  connectWalletText,
  submitButton,
  submitButtonSize = 'xLarge',
}: Props) {
  const t = useTranslations()
  const { status } = useAccount()
  const { switchChain } = useSwitchChain()
  const connectedToChain = useIsConnectedToExpectedNetwork(chainId)
  // we're setting the target chain, so it's a chain known to us and defined
  const targetChain = useChain(chainId)!
  const [unexpectedError, setUnexpectedError] = useState(false)

  const handleError = function (error: unknown) {
    if (!isUserRejection(error)) {
      setUnexpectedError(true)
      Sentry.captureException(error)
    }
  }

  const handleSwitchChain = function () {
    setUnexpectedError(false)
    try {
      switchChain({ chainId }, { onError: handleError })
    } catch (error) {
      handleError(error)
    }
  }

  if (walletIsConnected(status)) {
    return (
      <>
        {connectedToChain && submitButton}
        {!connectedToChain && (
          <div className="flex w-full flex-col gap-y-2">
            <Button
              onClick={handleSwitchChain}
              size={submitButtonSize}
              type="button"
            >
              {t('common.connect-to-network', { network: targetChain.name })}
            </Button>
            <UnexpectedError show={unexpectedError} />
          </div>
        )}
      </>
    )
  }

  return (
    <LazyConnectEvmWallet
      buttonSize={submitButtonSize}
      text={connectWalletText}
    />
  )
}
