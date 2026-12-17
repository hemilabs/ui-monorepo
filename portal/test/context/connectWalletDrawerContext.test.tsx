import {
  ConnectWalletDrawerContext,
  ConnectWalletDrawerProvider,
} from 'context/connectWalletDrawerContext'
import { useContext } from 'react'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'

const Opener = function () {
  const { openDrawer, walletType } = useContext(ConnectWalletDrawerContext)
  return (
    <>
      <button onClick={() => openDrawer('btc')}>Open BTC</button>
      <button onClick={() => openDrawer()}>Open</button>
      <p>{walletType ?? 'all'}</p>
    </>
  )
}

const renderProvider = () =>
  render(
    <ConnectWalletDrawerProvider>
      <Opener />
    </ConnectWalletDrawerProvider>,
  )

describe('ConnectWalletDrawerProvider', function () {
  it('should keep the wallet type the drawer was opened on', async function () {
    const screen = await renderProvider()

    await screen.getByRole('button', { name: 'Open BTC' }).click()

    await expect.element(screen.getByText('btc')).toBeVisible()
  })

  it('should forget the wallet type when opened without one', async function () {
    const screen = await renderProvider()

    await screen.getByRole('button', { name: 'Open BTC' }).click()
    await expect.element(screen.getByText('btc')).toBeVisible()
    await screen.getByRole('button', { exact: true, name: 'Open' }).click()

    await expect.element(screen.getByText('all')).toBeVisible()
  })
})
