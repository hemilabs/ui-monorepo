import { QueryClientProvider } from '@tanstack/react-query'
import { useDeposit } from 'app/[locale]/tunnel/_hooks/useDeposit'
import { TransactionsInProgressContext } from 'context/transactionsInProgressContext'
import { hemiSepolia } from 'hemi-viem'
import { type ReactNode } from 'react'
import { type EvmToken } from 'types/token'
import { EvmDepositStatus } from 'types/tunnel'
import { sepolia } from 'viem/chains'
import { describe, expect, it, vi } from 'vitest'
import { renderHook } from 'vitest-browser-react'

import { createTestQueryClient } from '../../../../createTestQueryClient'

const { depositErc20 } = vi.hoisted(() => ({ depositErc20: vi.fn() }))

vi.mock('@hemilabs/react-hooks/useEnsureConnectedTo', () => ({
  useEnsureConnectedTo: () => () => Promise.resolve(),
}))
vi.mock('@hemilabs/react-hooks/useNativeBalance', () => ({
  useNativeBalance: () => ({ queryKey: ['native-balance'] }),
}))
vi.mock('@hemilabs/react-hooks/useUpdateNativeBalanceAfterReceipt', () => ({
  useUpdateNativeBalanceAfterReceipt: () => vi.fn(),
}))
vi.mock('app/[locale]/tunnel/_hooks/useTunnelOperation', () => ({
  useTunnelOperation: () => ({ updateTxHash: vi.fn() }),
}))
vi.mock('hemi-tunnel-actions', async importOriginal => ({
  ...(await importOriginal()),
  depositErc20,
}))
vi.mock('hooks/useTunnelHistory', () => ({
  useTunnelHistory: () => ({}),
}))
vi.mock('hooks/useUmami', () => ({ useUmami: () => ({}) }))
vi.mock('utils/chainClients', async importOriginal => ({
  ...(await importOriginal()),
  getEvmL1PublicClient: () => ({}),
}))
vi.mock('wagmi', async importOriginal => ({
  ...(await importOriginal()),
  useAccount: () => ({
    address: '0xbb1de7bB6049a20ec360f26d468337476Ce2D38F',
  }),
  useWalletClient: () => ({ data: {} }),
}))

const approvalTxHash =
  '0x1111111111111111111111111111111111111111111111111111111111111111'

const renderDeposit = async function () {
  const listeners = new Map<string, ((...args: unknown[]) => void)[]>()
  depositErc20.mockReturnValue({
    emitter: {
      on: (event: string, listener: (...args: unknown[]) => void) =>
        listeners.set(event, (listeners.get(event) ?? []).concat(listener)),
    },
    promise: new Promise(() => undefined),
  })
  const updateTransaction = vi.fn()
  const queryClient = createTestQueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <TransactionsInProgressContext.Provider
        value={{
          addTransaction: vi.fn(),
          clearTransactionsInMemory: vi.fn(),
          transactions: [],
          updateTransaction,
        }}
      >
        {children}
      </TransactionsInProgressContext.Provider>
    </QueryClientProvider>
  )
  const { act, result } = await renderHook(
    () =>
      useDeposit({
        fromInput: '1',
        fromToken: {
          address: '0x2222222222222222222222222222222222222222',
          chainId: sepolia.id,
          decimals: 18,
        } as EvmToken,
        to: '0xbb1de7bB6049a20ec360f26d468337476Ce2D38F',
        toToken: {
          address: '0x3333333333333333333333333333333333333333',
          chainId: hemiSepolia.id,
          decimals: 18,
        } as EvmToken,
      }),
    { wrapper },
  )
  await act(() => result.current.mutate())
  await expect.poll(() => listeners.has('user-signed-approve')).toBe(true)

  const emit = (event: string, ...args: unknown[]) =>
    listeners.get(event)?.forEach(listener => listener(...args))
  emit('user-signed-approve', approvalTxHash)

  return { emit, updateTransaction }
}

describe('useDeposit', function () {
  it.each([
    ['approve-transaction-reverted', EvmDepositStatus.APPROVAL_TX_FAILED],
    ['approve-transaction-succeeded', EvmDepositStatus.APPROVAL_TX_COMPLETED],
  ])(
    'should store the approval status after %s',
    async function (event, status) {
      const { emit, updateTransaction } = await renderDeposit()

      emit(event, {})

      expect(updateTransaction).toHaveBeenCalledExactlyOnceWith(
        approvalTxHash,
        { status },
      )
    },
  )
})
