import { Badge } from 'app/[locale]/_components/badge'
import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'

const network = vi.hoisted(() => ({ type: 'mainnet' }))

vi.mock('hooks/useNetworkType', () => ({
  useNetworkType: () => [network.type],
}))

describe('Badge', function () {
  it('should render nothing on mainnet', async function () {
    network.type = 'mainnet'

    const screen = await render(<Badge />)

    expect(screen.container.innerHTML).toBe('')
  })

  it('should show the network on testnet', async function () {
    network.type = 'testnet'

    const screen = await render(<Badge />)

    await expect.element(screen.getByText('testnet')).toBeVisible()
  })
})
