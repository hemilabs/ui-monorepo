import { HemiChainProvider } from 'context/hemiChainContext'
import { useHemi } from 'hooks/useHemi'
import { hemiMainnet } from 'networks/hemiMainnet'
import { hemiTestnet } from 'networks/hemiTestnet'
import { type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderHook } from 'vitest-browser-react'

const network = vi.hoisted(() => ({ type: 'mainnet' }))

vi.mock('hooks/useNetworkType', () => ({
  useNetworkType: () => [network.type, vi.fn()],
}))

describe('useHemi', function () {
  it.each([
    ['mainnet', hemiMainnet.id],
    ['testnet', hemiTestnet.id],
  ])('should follow the %s network type', async function (type, chainId) {
    network.type = type
    const { result } = await renderHook(() => useHemi())
    expect(result.current.id).toBe(chainId)
  })

  it('should use the chain pinned by the provider', async function () {
    network.type = 'testnet'
    const wrapper = ({ children }: { children: ReactNode }) => (
      <HemiChainProvider chain={hemiMainnet}>{children}</HemiChainProvider>
    )
    const { result } = await renderHook(() => useHemi(), { wrapper })
    expect(result.current.id).toBe(hemiMainnet.id)
  })
})
